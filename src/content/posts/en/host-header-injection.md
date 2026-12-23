---
title: "Host header injection: what AllowedHosts really gives you"
highlight: AllowedHosts
description: "One setting in appsettings is not enough when your app sits behind a reverse proxy. I take apart the Forwarded headers and show where the app gets its public address from."
date: 2026-12-23
tags: [security, aspnetcore]
draft: false
---

## How the app knows its own address

When an app generates a password reset link, it usually builds it from `Request.Scheme` and `Request.Host`. The catch is that Host is a header sent by the client, so it can contain any domain.

```csharp title="ResetController.cs"
// This is how a vulnerable link is made
var link = $"{Request.Scheme}://{Request.Host}/reset?token={token}";
await mailer.SendAsync(user.Email, link);
```

The attack goes like this:

> [!FLOW]
> 1. ***ATTACKER*** Enters the victim's email in the reset form and sends the request with a changed `Host: evil.example`.
> 2. **APP** Generates a token for the victim's account and sends them the link `https://evil.example/reset?token=…`
> 3. **VICTIM** Gets a real email from the real app and clicks.
> 4. ***ATTACKER*** Receives the token on their own server, uses it on the real site and sets a password of their own.

Password reset is just the simplest example. The same bug can poison a cache with a response pointing to someone else's domain, or swap a redirect URI built from the request during an OIDC or SAML login.

## The actual fix: a fixed address

An app should not ask the client what its own name is. The public address is configuration:

```json title="appsettings.json"
{
  "PublicBaseUrl": "https://blog.example.com"
}
```

```csharp title="ResetController.cs"
var baseUrl = configuration["PublicBaseUrl"];
var link = $"{baseUrl}/reset?token={token}";
await mailer.SendAsync(user.Email, link);
```

Now the Host header can contain anything and the link still leads to you. Everything below is a second layer. `AllowedHosts` set up correctly will block this attack too, but the bug stays in the code and comes back with the first configuration mistake.

## What AllowedHosts does

The setting turns on host filtering middleware: a request with a Host header that is not on the list gets a 400 response before it reaches the controller. The default asterisk lets everything through, so in practice the filter is off.

```json title="appsettings.json"
{
  "AllowedHosts": "blog.example.com"
}
```

## Why there are two host lists

ASP.NET Core has two settings called `AllowedHosts`, and each checks a different header:

- **The host filter**, meaning `AllowedHosts` in `appsettings.json`, checks `Host`.
- **`ForwardedHeadersOptions.AllowedHosts`**, set in `Program.cs`, checks `X-Forwarded-Host`.

The latter only matters behind a proxy.

In production, an app rarely faces the internet directly. A reverse proxy, such as nginx, YARP or a load balancer, takes the traffic and sends the request on to the app. The app therefore sees a connection from the proxy, not from the client, and loses some details of the original request. The proxy can pass them in `X-Forwarded-*` headers, but do not count on it happening by itself: YARP sends them by default, while in nginx you have to add each one with `proxy_set_header`. ASP.NET Core does not process them by default either. The two that matter most are:

- `X-Forwarded-Host`: the domain the client asked for. It is useful when the proxy replaces Host with an internal one, such as `app.internal`.
- `X-Forwarded-Proto`: the client's protocol. The proxy usually terminates TLS and talks to the app over HTTP, so without this header the app thinks the client came over HTTP too.

Which Host reaches the app depends on the proxy configuration. If it keeps the original one (in nginx that is `proxy_set_header Host $host`), the host filter sees the public domain and `X-Forwarded-Host` is not needed. The example from the previous section is then enough.

If the proxy replaces Host, the check goes like this:

> [!FLOW]
> 1. **CLIENT** `Host: blog.example.com`
> 2. **PROXY** `Host: app.internal`\
>    `X-Forwarded-Host: blog.example.com`
> 3. ***HOST FILTER*** Checks the `Host` set by the proxy. An unknown host gets a 400.
> 4. ***FORWARDED HEADERS*** `UseForwardedHeaders` checks `X-Forwarded-Host`. A known host replaces `Host`, an unknown one is ignored.
> 5. **CONTROLLER** `Request.Host` is `blog.example.com`

So `appsettings.json` has to contain the internal host. If it still said `blog.example.com`, every request from the proxy would get a 400:

```json title="appsettings.json"
{
  "AllowedHosts": "app.internal"
}
```

The host filter does not see the host the app ends up using, though. What protects you from the attack is `ForwardedHeadersOptions.AllowedHosts`:

```csharp title="Program.cs"
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto
                       | ForwardedHeaders.XForwardedHost;
    o.KnownProxies.Add(IPAddress.Parse("10.0.0.5"));
    o.AllowedHosts = ["blog.example.com"];
});
```

`o.AllowedHosts` is that very `ForwardedHeadersOptions.AllowedHosts`: the list of domains the app will accept from `X-Forwarded-Host`.

`KnownProxies` is the list of trusted proxies. `X-Forwarded-*` headers only count when the request came from an address on that list, here `10.0.0.5`. Without this condition, anyone could set them.

The two `AllowedHosts` settings react differently to an unknown host. The host filter rejects the request with a 400, while `ForwardedHeadersOptions.AllowedHosts` only ignores the suspicious header and keeps the Host from the proxy. By default it is empty and lets every host through.

## The trap: Docker and Clear()

`X-Forwarded-Host` is plain text that anyone can send. How is the app supposed to know it was written by the proxy and not by an attacker? It looks at the IP address the connection came from and compares it with a list of trusted ones.

**Without Docker it usually just works.** When the proxy and the app run on one machine, the proxy connects from `127.0.0.1`, and that address is trusted by default.

**In Docker it stops working.** The proxy and the app are separate containers, each with its own address. The app sees a connection from `172.18.0.3`, does not know that address and skips the headers. You will not see any error: the "Unknown proxy" entry is logged at Debug level, which is off by default. All you see are the effects:

- Without `X-Forwarded-Host`, links contain the internal domain, such as `app.internal`.
- Without `X-Forwarded-Proto`, links start with `http://`. If the app enforces HTTPS, you get a loop: it redirects the client to HTTPS, the proxy sends the request over HTTP again, and round it goes.

> [!WARNING]
> A popular "fix" is `KnownProxies.Clear()` and `KnownIPNetworks.Clear()`. It sounds like "trust nobody", but it does the opposite: empty lists mean "do not check who sent this".

Once the lists are cleared, links start working, so it looks like success. But now anyone who can reach the app without going through the proxy, for example through a published container port, can set these headers themselves. Only `ForwardedHeadersOptions.AllowedHosts` still stops a foreign host, and nothing checks `X-Forwarded-Proto`.

Instead of clearing the lists, add the network your proxy runs in:

```csharp title="Program.cs"
o.KnownIPNetworks.Add(new(IPAddress.Parse("172.18.0.0"), 16));
```

That covers every address starting with `172.18.`. Containers in this network are trusted, everything else is not. You can look up your network's address with `docker network inspect`.

## Loot: a checklist for your app

- [ ] Links in emails and redirect URIs are built from a fixed address in the configuration, not from the request.
- [ ] `AllowedHosts` in `appsettings.json` has the specific host that reaches the app, not an asterisk.
- [ ] If the proxy replaces `Host`, `ForwardedHeadersOptions.AllowedHosts` contains the domain people open the site at, such as `blog.example.com`.
- [ ] The list of trusted proxies or networks is explicit, and nobody clears it.

## Further reading

- [Configure ASP.NET Core to work with proxy servers and load balancers](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer) (Microsoft)
- [Host filtering with Kestrel](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel/host-filtering) (Microsoft)
- [HTTP Host header attacks](https://portswigger.net/web-security/host-header) (PortSwigger)
