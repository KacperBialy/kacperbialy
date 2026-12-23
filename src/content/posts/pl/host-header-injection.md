---
title: "Host header injection: co naprawdę daje AllowedHosts"
highlight: AllowedHosts
description: "Jedno ustawienie w appsettings nie wystarczy, kiedy aplikacja stoi za reverse proxy. Rozkładam na części nagłówki Forwarded i to, skąd aplikacja bierze swój publiczny adres."
date: 2026-12-23
tags: [security, aspnetcore]
draft: false
---

## Skąd aplikacja zna swój adres

Kiedy aplikacja generuje link do resetu hasła, zwykle skleja go z `Request.Scheme` i `Request.Host`. Tyle że Host to nagłówek, który wysyła klient, więc może w nim być dowolna domena.

```csharp title="ResetController.cs"
// Tak powstaje podatny link
var link = $"{Request.Scheme}://{Request.Host}/reset?token={token}";
await mailer.SendAsync(user.Email, link);
```

Atak wygląda tak:

> [!FLOW]
> 1. ***ATAKUJĄCY*** Wpisuje w formularzu resetu maila ofiary i wysyła żądanie z podmienionym `Host: evil.example`.
> 2. **APLIKACJA** Generuje token dla konta ofiary i wysyła jej link `https://evil.example/reset?token=…`
> 3. **OFIARA** Dostaje prawdziwego maila od prawdziwej aplikacji i klika.
> 4. ***ATAKUJĄCY*** Odbiera token na swoim serwerze, używa go na właściwej stronie i ustawia własne hasło.

Reset hasła to tylko najprostszy przykład. Ten sam błąd pozwala zatruć cache odpowiedzią z cudzą domeną albo podmienić redirect URI budowany z żądania przy logowaniu przez OIDC lub SAML.

## Właściwa poprawka: stały adres

Aplikacja nie powinna pytać klienta, jak się nazywa. Publiczny adres to konfiguracja:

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

Teraz nagłówek Host może zawierać cokolwiek, a link i tak prowadzi do Ciebie. Wszystko poniżej to druga warstwa. Dobrze ustawione `AllowedHosts` też zablokuje ten atak, ale błąd zostaje w kodzie i wraca przy pierwszej pomyłce w konfiguracji.

## Co robi AllowedHosts

Ustawienie włącza middleware filtrujący hosty: żądanie z nagłówkiem Host spoza listy dostaje odpowiedź 400, zanim dotrze do kontrolera. Domyślna gwiazdka przepuszcza wszystko, więc w praktyce filtr jest wyłączony.

```json title="appsettings.json"
{
  "AllowedHosts": "blog.example.com"
}
```

## Dlaczego są dwie listy hostów

W ASP.NET Core są dwa ustawienia o nazwie `AllowedHosts` i każde sprawdza inny nagłówek:

- **Filtr hostów**, czyli `AllowedHosts` w `appsettings.json`, sprawdza `Host`.
- **`ForwardedHeadersOptions.AllowedHosts`**, ustawiane w `Program.cs`, sprawdza `X-Forwarded-Host`.

To drugie ma znaczenie dopiero za proxy.

Na produkcji aplikacja rzadko stoi wprost w internecie. Ruch przyjmuje reverse proxy, czyli nginx, YARP albo load balancer, i dopiero ono wysyła żądanie do aplikacji. Aplikacja widzi więc połączenie od proxy, a nie od klienta, i traci część informacji o oryginalnym żądaniu. Proxy może je przekazać w nagłówkach `X-Forwarded-*`, ale nie licz na to, że zrobi to samo z siebie: YARP wysyła je domyślnie, a w nginx każdy trzeba dodać przez `proxy_set_header`. ASP.NET Core też domyślnie ich nie przetwarza. Dwa najważniejsze to:

- `X-Forwarded-Host`: domena, o którą prosił klient. Przydaje się, gdy proxy podmienia Host na wewnętrzny, na przykład `app.internal`.
- `X-Forwarded-Proto`: protokół klienta. Proxy zwykle kończy TLS u siebie i rozmawia z aplikacją po HTTP, więc bez tego nagłówka aplikacja myśli, że klient też przyszedł po HTTP.

To, jaki Host dociera do aplikacji, zależy od konfiguracji proxy. Jeśli zachowuje oryginalny (w nginx to `proxy_set_header Host $host`), filtr hostów widzi publiczną domenę, a `X-Forwarded-Host` nie jest potrzebny. Przykład z poprzedniej sekcji wtedy wystarcza.

Jeśli proxy podmienia Host, sprawdzanie wygląda tak:

> [!FLOW]
> 1. **KLIENT** `Host: blog.example.com`
> 2. **PROXY** `Host: app.internal`\
>    `X-Forwarded-Host: blog.example.com`
> 3. ***FILTR HOSTÓW*** Sprawdza `Host` ustawiony przez proxy. Obcy host dostaje 400.
> 4. ***NAGŁÓWKI FORWARDED*** `UseForwardedHeaders` sprawdza `X-Forwarded-Host`. Znany host zastępuje `Host`, a obcy jest ignorowany.
> 5. **KONTROLER** `Request.Host` to `blog.example.com`

W `appsettings.json` musi więc być host wewnętrzny. Gdyby zostało tam `blog.example.com`, każde żądanie od proxy dostałoby 400:

```json title="appsettings.json"
{
  "AllowedHosts": "app.internal"
}
```

Filtr hostów nie widzi jednak hosta, którego aplikacja ostatecznie używa. Przed atakiem chroni wtedy `ForwardedHeadersOptions.AllowedHosts`:

```csharp title="Program.cs"
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto
                       | ForwardedHeaders.XForwardedHost;
    o.KnownProxies.Add(IPAddress.Parse("10.0.0.5"));
    o.AllowedHosts = ["blog.example.com"];
});
```

`o.AllowedHosts` to właśnie `ForwardedHeadersOptions.AllowedHosts`: lista domen, które aplikacja przyjmie z `X-Forwarded-Host`.

`KnownProxies` to lista zaufanych proxy. Nagłówki `X-Forwarded-*` liczą się tylko wtedy, gdy żądanie przyszło z adresu z tej listy, tutaj `10.0.0.5`. Bez tego warunku mógłby je ustawić każdy.

Oba ustawienia `AllowedHosts` inaczej reagują na obcy host. Filtr hostów odrzuca żądanie z kodem 400, a `ForwardedHeadersOptions.AllowedHosts` tylko ignoruje podejrzany nagłówek i zostawia Host od proxy. Domyślnie jest puste i przepuszcza każdy host.

## Pułapka: Docker i Clear()

`X-Forwarded-Host` to zwykły tekst, który może wysłać każdy. Skąd aplikacja ma wiedzieć, że napisało go proxy, a nie atakujący? Patrzy na adres IP, z którego przyszło połączenie, i porównuje go z listą zaufanych.

**Bez Dockera zwykle działa to samo.** Gdy proxy i aplikacja stoją na jednej maszynie, proxy łączy się z `127.0.0.1`, a ten adres jest zaufany domyślnie.

**W Dockerze przestaje.** Proxy i aplikacja to osobne kontenery, każdy z własnym adresem. Aplikacja widzi połączenie z `172.18.0.3`, nie zna tego adresu i pomija nagłówki. Nie zobaczysz przy tym żadnego błędu: wpis „Unknown proxy” trafia do logów na poziomie Debug, a ten jest domyślnie wyłączony. Widać tylko skutki:

- Bez `X-Forwarded-Host` w linkach jest domena wewnętrzna, na przykład `app.internal`.
- Bez `X-Forwarded-Proto` linki zaczynają się od `http://`. Jeśli aplikacja wymusza HTTPS, powstaje pętla: przekierowuje klienta na HTTPS, proxy znów przysyła żądanie po HTTP, i tak w kółko.

> [!WARNING]
> Popularna „naprawa” to `KnownProxies.Clear()` i `KnownIPNetworks.Clear()`. Brzmi jak „nie ufaj nikomu”, ale działa odwrotnie: puste listy znaczą „nie sprawdzaj, kto wysłał”.

Po wyczyszczeniu list linki zaczynają działać, więc wygląda to na sukces. Tyle że teraz każdy, kto dosięgnie aplikacji z pominięciem proxy, na przykład przez wystawiony port kontenera, może sam ustawić te nagłówki. Obcy host zatrzyma już tylko `ForwardedHeadersOptions.AllowedHosts`, a `X-Forwarded-Proto` nie sprawdzi nic.

Zamiast czyścić listy, dopisz do nich sieć, w której działa proxy:

```csharp title="Program.cs"
o.KnownIPNetworks.Add(new(IPAddress.Parse("172.18.0.0"), 16));
```

To wszystkie adresy zaczynające się od `172.18.`. Kontenery z tej sieci są zaufane, cała reszta nie. Adres swojej sieci sprawdzisz przez `docker network inspect`.

## Loot: checklista dla Twojej aplikacji

- [ ] Linki w mailach i redirect URI powstają ze stałego adresu z konfiguracji, nie z żądania.
- [ ] `AllowedHosts` w `appsettings.json` ma konkretny host, który dociera do aplikacji, nie gwiazdkę.
- [ ] Jeśli proxy podmienia `Host`, w `ForwardedHeadersOptions.AllowedHosts` jest domena, pod którą ludzie otwierają stronę, na przykład `blog.example.com`.
- [ ] Lista zaufanych proxy lub sieci jest jawna i nikt jej nie czyści.

## Do poczytania

- [Konfiguracja ASP.NET Core za proxy](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/proxy-load-balancer) (Microsoft)
- [Filtrowanie hostów w Kestrelu](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/servers/kestrel/host-filtering) (Microsoft)
- [HTTP Host header attacks](https://portswigger.net/web-security/host-header) (PortSwigger)
