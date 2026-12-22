---
# STARTER DRAFT. Translation of the placeholder text from the mockup: rewrite it together with the Polish version before publishing.
title: "Host header injection: what AllowedHosts really gives you"
highlight: AllowedHosts
description: "One setting in appsettings is not enough when your app sits behind a reverse proxy. I take apart the Forwarded headers and show where the app gets its public address from."
date: 2026-12-12
tags: [security, aspnetcore]
draft: false
---

## How the app knows its own address

When an app generates a password reset link, it usually builds it from `Request.Scheme` and `Request.Host`. The catch is that Host is a header sent by the client. If nothing checks it along the way, the attacker gets to pick the domain that ends up in the victim's email.

```csharp title="ResetController.cs"
// This is how a vulnerable link is made
var link = $"{Request.Scheme}://{Request.Host}/reset?token={token}";
await mailer.SendAsync(user.Email, link);
```

The victim gets a real email with a real token, but the link leads to the attacker's server. One click is all it takes.

## What AllowedHosts does

The setting turns on host filtering middleware: a request with a Host header that is not on the list gets a 400 response before it reaches the controller. The default asterisk lets everything through, so in practice the filter is off.

```json title="appsettings.json"
{
  "AllowedHosts": "blog.example.com;www.example.com"
}
```

## A reverse proxy changes the rules

> [!WARNING]
> Behind a proxy, the app receives the Host set by the proxy, while the original one sits in `X-Forwarded-Host`. The filter is then checking something other than what you think.

That is why Forwarded headers need to be configured deliberately: state which proxy you trust, and separately restrict the hosts that may arrive in the forwarded header.

```csharp title="Program.cs"
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto
                       | ForwardedHeaders.XForwardedHost;
    o.KnownProxies.Add(IPAddress.Parse("10.0.0.5"));
    o.AllowedHosts = ["blog.example.com"];
});
```

## Loot: checklist

- [x] `AllowedHosts` lists specific domains, not an asterisk.
- [x] The list of trusted proxies is explicit.
- [x] Hosts from Forwarded headers are restricted too.
- [ ] Links in emails are built from a fixed address in the configuration, not from the request.
