---
title: "String interning in C#: what the runtime does and what string.Intern costs"
highlight: string.Intern
description: "The runtime shares one object between identical string literals, and string.Intern lets you opt in for everything else. The second part has a price list worth reading first."
date: 2026-12-23
tags: [dotnet, csharp, performance]
draft: false
---

String interning is one of those topics everyone has met in an interview and almost nobody has met in a profiler. I wanted to know what the runtime does on its own, what `string.Intern` adds, and why the usual advice is "know it exists, then mostly leave it alone".

The short version: literals are deduplicated for free, runtime strings never are, and the built-in pool is a one-way door with a lock on it.

## The mechanism: one object per unique text

The CLR keeps a table of strings, the intern pool. A string in the pool is the canonical instance for its characters: everyone who asks for that text gets a reference to the same heap object.

```csharp title="Program.cs"
string a = "hello";
string b = "hello";

Console.WriteLine(a == b);                // True: same characters
Console.WriteLine(ReferenceEquals(a, b)); // True: same object
```

Two variables, one allocation. This is safe only because strings are immutable. If one holder could change the characters, every other holder would see it.

## Free interning: literals and constants

You get interning without asking in two cases:

- **String literals.** Every `"hello"` in your code ends up as one object. The compiler stores each distinct literal once in the assembly's metadata, and the runtime puts it in the pool the first time the code that loads it runs.
- **Compile-time constants.** `"foo" + "bar"` is folded into `"foobar"` by the compiler, so it is a literal like any other. The same goes for `const` strings and constant interpolated strings.

Everything built while the program runs is a fresh object, even when the text already exists in the pool: `new string(...)`, `string.Concat(x, y)`, `$"{name}"`, `StringBuilder.ToString()`, values from a JSON payload, lines from a file.

```csharp title="Program.cs"
string a = "hello";
string b = new string(new[] { 'h', 'e', 'l', 'l', 'o' });

Console.WriteLine(a == b);                // True: same characters
Console.WriteLine(ReferenceEquals(a, b)); // False: two objects
```

**Don't compare strings by reference.** `ReferenceEquals(status, "Active")` is true only while `status` also comes from a literal. The day that value arrives from a database, a config file or a JSON payload, the text is the same, the object is not, and the check quietly turns false. Compare strings with `==`, and keep `ReferenceEquals` for poking at the pool out of curiosity.

> [!TIP]
> One more detail for the curious: since .NET 8, literals live on a separate non-GC ("frozen") heap. `GC.GetGeneration("hello")` can return `int.MaxValue` there, which is the runtime's way of saying "this one is not going anywhere".

## The manual controls: Intern and IsInterned

`System.String` exposes the pool through two static methods.

```csharp title="Program.cs"
string runtime = new string(new[] { 'h', 'e', 'l', 'l', 'o' });

// Returns the pooled instance if the text is already there.
// Otherwise adds this instance to the pool and returns it.
string interned = string.Intern(runtime);
Console.WriteLine(ReferenceEquals(interned, "hello")); // True

// Looks, but never adds. Null means "not in the pool".
string? existing = string.IsInterned(runtime);
```

`Intern` is "get or add". `IsInterned` is "get or null", and despite the name it returns a string, not a bool.

The use case is a small set of values that repeat a lot in data you load at runtime: a status column, a country code, a log level parsed from ten million lines. Ten million `"Warning"` strings become ten million references to one.

## Boss fight: what string.Intern costs

The built-in pool has four properties you cannot configure.

**Interned strings are never collected.** The pool holds a strong reference until the process exits. Intern a bounded vocabulary and nothing happens. Intern user input, request paths or anything with unbounded variety and you have written a memory leak with a very respectable API name.

**There is one pool per process.** Your code, your dependencies and the runtime all share it. Nobody can clear it, including you.

**You still pay for the allocation.** `Intern` takes a `string`, so the duplicate already exists by the time you call it. Interning lowers the memory you *retain*, because the duplicate becomes garbage right away. It does not lower the amount you *allocate*.

**Under the JIT it is slow, and worse in parallel.** The pool lives in native code behind a lock. [Sergey Teplyakov measured it](https://sergeyteplyakov.github.io/Blog/benchmarking/2023/12/10/Intern_or_Not_Intern.html) on .NET 8: interning 1 million strings in parallel took about 823 ms with `string.Intern` and about 32 ms with a plain `ConcurrentDictionary`. His profile of a production service showed roughly 96% of the time spent in spin locks inside the string table. Native AOT has a different, managed implementation with lock-free reads, and there the built-in pool keeps up.

The benefit usually quoted on the other side is faster equality. It is real but small: `string.Equals` checks references first, so two interned equal strings compare in one instruction. Unequal strings still get the normal treatment, and that one was already fast.

## The practical fix: bring your own pool

Interning is just "give me the canonical instance for this text". A dictionary does that, and you decide how long it lives.

```csharp title="StringPool.cs"
public sealed class StringPool
{
    private readonly ConcurrentDictionary<string, string> _pool =
        new(StringComparer.Ordinal);

    public string Intern(string value) => _pool.GetOrAdd(value, value);

    public void Clear() => _pool.Clear();
}
```

This version fixes three of the four problems above. It is scoped to whatever owns it, for example one import job. It can be cleared, after which the strings are ordinary garbage. And it has no global lock.

The fourth problem, allocating the duplicate first, needs a lookup by `ReadOnlySpan<char>`, so you can find the pooled string before creating a new one. Two options:

- `StringPool` from `CommunityToolkit.HighPerformance`, which takes spans and has a bounded size.
- On .NET 9 and later, `GetAlternateLookup<ReadOnlySpan<char>>()` on your own dictionary.

Both matter when you parse text and the value is a slice of a larger buffer.

## When to bother

Most code never needs any of this. Literals are shared, `==` compares characters, and nothing else matters.

Interning earns its place when a memory profile shows the same strings thousands of times over, and the set of distinct values is small. Keep in mind that interning is the technique and `string.Intern` is only one implementation of it. For data you load at runtime, your own pool is the better default. `string.Intern` is fine for a small fixed vocabulary that lives as long as the process, but under the JIT it buys you nothing there beyond less code.

## Loot

- [ ] Compare strings with `==` or `string.Equals`, never with `ReferenceEquals`.
- [ ] Take a memory profile before interning anything. Duplicated strings show up clearly in a heap dump.
- [ ] Never pass unbounded input (user text, URLs, IDs) to `string.Intern`.
- [ ] Prefer a scoped `ConcurrentDictionary<string, string>` pool that you can clear.
- [ ] If you parse from spans, look up the pooled string before allocating a new one.
- [ ] On hot multi-threaded paths under the JIT, measure `string.Intern` before trusting it.

## Further reading

- [String.Intern method](https://learn.microsoft.com/en-us/dotnet/fundamentals/runtime-libraries/system-string-intern), Microsoft Learn
- [String Interning: To Use or Not to Use?](https://sergeyteplyakov.github.io/Blog/benchmarking/2023/12/10/Intern_or_Not_Intern.html), Sergey Teplyakov, the benchmarks quoted above
- [GC.GetGeneration might return Int32.MaxValue](https://learn.microsoft.com/en-us/dotnet/core/compatibility/core-libraries/8.0/getgeneration-return-value), Microsoft Learn, on the non-GC heap in .NET 8
