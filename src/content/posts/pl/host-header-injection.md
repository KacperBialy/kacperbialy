---
# STARTER DRAFT. Placeholder text from the mockup: rewrite it in your own words and add your own examples before publishing.
title: "Host header injection: co naprawdę daje AllowedHosts"
highlight: AllowedHosts
description: "Jedno ustawienie w appsettings nie wystarczy, kiedy aplikacja stoi za reverse proxy. Rozkładam na części nagłówki Forwarded i to, skąd aplikacja bierze swój publiczny adres."
date: 2026-12-12
tags: [security, aspnetcore]
draft: false
---

## Skąd aplikacja zna swój adres

Kiedy aplikacja generuje link do resetu hasła, zwykle skleja go z `Request.Scheme` i `Request.Host`. Tyle że Host to nagłówek, który wysyła klient. Jeśli nikt go po drodze nie sprawdzi, atakujący sam wybiera domenę, która trafi do maila ofiary.

```csharp title="ResetController.cs"
// Tak powstaje podatny link
var link = $"{Request.Scheme}://{Request.Host}/reset?token={token}";
await mailer.SendAsync(user.Email, link);
```

Ofiara dostaje prawdziwego maila z prawdziwym tokenem, ale link prowadzi na serwer atakującego. Wystarczy jedno kliknięcie.

## Co robi AllowedHosts

Ustawienie włącza middleware filtrujący hosty: żądanie z nagłówkiem Host spoza listy dostaje odpowiedź 400, zanim dotrze do kontrolera. Domyślna gwiazdka przepuszcza wszystko, więc w praktyce filtr jest wyłączony.

```json title="appsettings.json"
{
  "AllowedHosts": "blog.example.com;www.example.com"
}
```

## Reverse proxy zmienia zasady

> [!WARNING]
> Za proxy do aplikacji dociera Host ustawiony przez proxy, a oryginalny siedzi w `X-Forwarded-Host`. Filtr sprawdza wtedy coś innego, niż myślisz.

Dlatego obsługę nagłówków Forwarded trzeba skonfigurować świadomie: wskazać, którym proxy ufasz, i osobno ograniczyć hosty, jakie mogą przyjść w nagłówku przekazanym dalej.

```csharp title="Program.cs"
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedProto
                       | ForwardedHeaders.XForwardedHost;
    o.KnownProxies.Add(IPAddress.Parse("10.0.0.5"));
    o.AllowedHosts = ["blog.example.com"];
});
```

## Loot: checklista

- [x] `AllowedHosts` ma konkretne domeny, nie gwiazdkę.
- [x] Lista zaufanych proxy jest jawna.
- [x] Hosty z nagłówków Forwarded też są ograniczone.
- [ ] Linki w mailach powstają ze stałego adresu z konfiguracji, nie z żądania.
