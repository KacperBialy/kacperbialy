---
title: "String interning w C#: co robi runtime, a ile kosztuje string.Intern"
highlight: string.Intern
description: "Runtime trzyma jeden obiekt dla identycznych literałów, a string.Intern pozwala zrobić to samo z resztą stringów. Ta druga część ma swój cennik i warto go najpierw przeczytać."
date: 2026-12-23
tags: [dotnet, csharp, performance]
draft: false
---

String interning to jeden z tych tematów, które każdy widział na rozmowie o pracę, a prawie nikt w profilerze. Chciałem sprawdzić, co runtime robi sam z siebie, co dodaje `string.Intern` i dlaczego zwykle słyszy się radę: „wiedz, że istnieje, i raczej nie ruszaj”.

W skrócie: literały są deduplikowane za darmo, stringi tworzone w trakcie działania nigdy, a wbudowana pula to drzwi tylko w jedną stronę, i to z blokadą.

## Mechanizm: jeden obiekt na każdy tekst

CLR prowadzi tablicę stringów, czyli intern pool. String z puli jest wzorcową instancją dla swoich znaków: każdy, kto poprosi o ten tekst, dostaje referencję do tego samego obiektu na stercie.

```csharp title="Program.cs"
string a = "hello";
string b = "hello";

Console.WriteLine(a == b);                // True: te same znaki
Console.WriteLine(ReferenceEquals(a, b)); // True: ten sam obiekt
```

Dwie zmienne, jedna alokacja. To bezpieczne tylko dlatego, że stringi są niezmienne. Gdyby jeden z posiadaczy mógł podmienić znaki, zobaczyliby to wszyscy pozostali.

## Interning za darmo: literały i stałe

Bez proszenia dostajesz interning w dwóch przypadkach:

- **Literały.** Każde `"hello"` w kodzie kończy jako jeden obiekt. Kompilator zapisuje każdy unikalny literał raz w metadanych assembly, a runtime wkłada go do puli, gdy po raz pierwszy wykona kod, który go ładuje.
- **Stałe czasu kompilacji.** Kompilator skleja `"foo" + "bar"` w `"foobar"`, więc to zwykły literał. Tak samo działają stringi `const` i stałe stringi interpolowane.

Wszystko, co powstaje w trakcie działania programu, to nowy obiekt, nawet jeśli taki tekst już jest w puli: `new string(...)`, `string.Concat(x, y)`, `$"{name}"`, `StringBuilder.ToString()`, wartości z JSON-a, linie z pliku.

```csharp title="Program.cs"
string a = "hello";
string b = new string(new[] { 'h', 'e', 'l', 'l', 'o' });

Console.WriteLine(a == b);                // True: te same znaki
Console.WriteLine(ReferenceEquals(a, b)); // False: dwa obiekty
```

**Nie porównuj stringów przez referencję.** `ReferenceEquals(status, "Active")` daje true tylko dopóty, dopóki `status` też pochodzi z literału. W dniu, w którym ta wartość przyjdzie z bazy, pliku konfiguracyjnego albo JSON-a, tekst będzie ten sam, obiekt już nie, a warunek po cichu zacznie zwracać false. Porównuj stringi przez `==`, a `ReferenceEquals` zostaw do zaglądania do puli z ciekawości.

> [!TIP]
> Jeszcze jeden szczegół dla ciekawskich: od .NET 8 literały leżą na osobnej stercie, której GC nie sprząta („frozen heap”). `GC.GetGeneration("hello")` może tam zwrócić `int.MaxValue`. Runtime mówi w ten sposób: „ten nigdzie się nie wybiera”.

## Ręczne sterowanie: Intern i IsInterned

`System.String` udostępnia pulę przez dwie metody statyczne.

```csharp title="Program.cs"
string runtime = new string(new[] { 'h', 'e', 'l', 'l', 'o' });

// Zwraca instancję z puli, jeśli taki tekst już tam jest.
// Jeśli nie, dodaje tę instancję do puli i ją zwraca.
string interned = string.Intern(runtime);
Console.WriteLine(ReferenceEquals(interned, "hello")); // True

// Sprawdza, ale nigdy nie dodaje. Null oznacza „nie ma w puli”.
string? existing = string.IsInterned(runtime);
```

`Intern` to „pobierz albo dodaj”. `IsInterned` to „pobierz albo null” i mimo nazwy zwraca string, a nie bool.

Przydaje się to przy małym zbiorze wartości, które często powtarzają się w danych ładowanych w trakcie działania: kolumna ze statusem, kod kraju, poziom logowania z dziesięciu milionów linii. Dziesięć milionów stringów `"Warning"` zamienia się w dziesięć milionów referencji do jednego.

## Boss fight: ile kosztuje string.Intern

Wbudowana pula ma cztery cechy, których nie da się skonfigurować.

**Stringi z puli nigdy nie są zwalniane.** Pula trzyma silną referencję aż do końca procesu. Przy ograniczonym słowniku nic się nie stanie. Wrzuć tam dane od użytkowników, ścieżki żądań albo cokolwiek o nieograniczonej różnorodności i masz wyciek pamięci z bardzo szacowną nazwą API.

**Jest jedna pula na proces.** Współdzielą ją Twój kod, zależności i runtime. Nikt nie może jej wyczyścić, Ty też nie.

**Za alokację i tak płacisz.** `Intern` przyjmuje `string`, więc w chwili wywołania duplikat już istnieje. Interning zmniejsza pamięć, którą *trzymasz*, bo duplikat od razu staje się śmieciem. Nie zmniejsza tej, którą *alokujesz*.

**Pod JIT-em jest wolny, a równolegle jeszcze wolniejszy.** Pula żyje w kodzie natywnym, za blokadą. [Sergey Teplyakov to zmierzył](https://sergeyteplyakov.github.io/Blog/benchmarking/2023/12/10/Intern_or_Not_Intern.html) na .NET 8: równoległy interning miliona stringów zajął około 823 ms przez `string.Intern` i około 32 ms przez zwykły `ConcurrentDictionary`. W profilu jego usługi produkcyjnej mniej więcej 96% czasu szło na spin locki w tablicy stringów. Native AOT ma inną, zarządzaną implementację z odczytem bez blokad i tam wbudowana pula dotrzymuje kroku.

Po drugiej stronie wymienia się zwykle szybsze porównywanie. Zysk jest prawdziwy, ale mały: `string.Equals` najpierw sprawdza referencje, więc dwa równe stringi z puli porównuje jedną instrukcją. Różne stringi przechodzą normalną ścieżkę, a ta i tak była szybka.

## Praktyczna poprawka: własna pula

Interning to po prostu „daj mi wzorcową instancję tego tekstu”. Słownik też to potrafi, a Ty decydujesz, jak długo żyje.

```csharp title="StringPool.cs"
public sealed class StringPool
{
    private readonly ConcurrentDictionary<string, string> _pool =
        new(StringComparer.Ordinal);

    public string Intern(string value) => _pool.GetOrAdd(value, value);

    public void Clear() => _pool.Clear();
}
```

Ta wersja rozwiązuje trzy z czterech problemów. Żyje tyle, ile jej właściciel, na przykład jeden import. Da się ją wyczyścić i wtedy stringi stają się zwykłymi śmieciami. I nie ma globalnej blokady.

Czwarty problem, czyli alokacja duplikatu, wymaga wyszukiwania po `ReadOnlySpan<char>`, żeby znaleźć string w puli, zanim powstanie nowy. Są dwie opcje:

- `StringPool` z `CommunityToolkit.HighPerformance`, który przyjmuje spany i ma ograniczony rozmiar.
- Od .NET 9 `GetAlternateLookup<ReadOnlySpan<char>>()` na własnym słowniku.

Obie mają znaczenie, gdy parsujesz tekst, a wartość jest wycinkiem większego bufora.

## Kiedy w ogóle się tym zajmować

Większość kodu nigdy tego nie potrzebuje. Literały są współdzielone, `==` porównuje znaki i nic więcej się nie liczy.

Interning ma sens, gdy profil pamięci pokazuje te same stringi po tysiące razy, a zbiór różnych wartości jest mały. Pamiętaj, że interning to technika, a `string.Intern` to tylko jedna z jej implementacji. Dla danych ładowanych w trakcie działania lepszym domyślnym wyborem jest własna pula. `string.Intern` wystarczy dla małego, stałego słownika, który żyje tyle co proces, ale pod JIT-em jedyne, co tam zyskujesz, to mniej kodu.

## Loot

- [ ] Porównuj stringi przez `==` albo `string.Equals`, nigdy przez `ReferenceEquals`.
- [ ] Zanim cokolwiek zinternujesz, zrób profil pamięci. Zduplikowane stringi dobrze widać w zrzucie sterty.
- [ ] Nigdy nie przekazuj do `string.Intern` nieograniczonych danych (tekst od użytkowników, adresy URL, identyfikatory).
- [ ] Wybierz własną pulę na `ConcurrentDictionary<string, string>`, którą możesz wyczyścić.
- [ ] Jeśli parsujesz ze spanów, poszukaj stringa w puli, zanim zaalokujesz nowy.
- [ ] Na gorących ścieżkach wielowątkowych pod JIT-em zmierz `string.Intern`, zanim mu zaufasz.

## Do poczytania

- [String.Intern method](https://learn.microsoft.com/en-us/dotnet/fundamentals/runtime-libraries/system-string-intern), Microsoft Learn
- [String Interning: To Use or Not to Use?](https://sergeyteplyakov.github.io/Blog/benchmarking/2023/12/10/Intern_or_Not_Intern.html), Sergey Teplyakov, źródło przytoczonych pomiarów
- [GC.GetGeneration might return Int32.MaxValue](https://learn.microsoft.com/en-us/dotnet/core/compatibility/core-libraries/8.0/getgeneration-return-value), Microsoft Learn, o stercie poza GC w .NET 8
