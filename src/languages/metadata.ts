// Shared by the static pages and the editor. Keep browser-only modules out of the build script.
export const languages = {
  cpp: {
    name: 'C++',
    description:
      'Compile and run C++ online with Clang. Try the std::cout example, edit the program and see the output in your browser.',
    example: `#include <iostream>

int main() {
    std::cout << "Hello, C++!" << std::endl;
    return 0;
}`,
  },
  c: {
    name: 'C',
    description:
      'Write and run C online with Clang. Start with a small program that prints a line using puts from stdio.h, then try your own code.',
    example: `#include <stdio.h>

int main(void) {
    puts("Hello, C!");
    return 0;
}`,
  },
  csharp: {
    name: 'C#',
    description:
      'Run C# in your browser with Roslyn and .NET WebAssembly. Try a top-level statement and print the result with Console.WriteLine.',
    example: `using System;

Console.WriteLine("Hello, C#!");`,
  },
  go: {
    name: 'Go',
    description:
      'Run Go online with the Yaegi interpreter. Edit the main package and try fmt.Println to see the output in the terminal.',
    example: `package main

import "fmt"

func main() {
    fmt.Println("Hello, Go!")
}`,
  },
  java: {
    name: 'Java',
    description:
      'Compile and run Java in the browser with javac and TeaVM. Start with the Main class and print a line with System.out.println.',
    example: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}`,
  },
  javascript: {
    name: 'JavaScript',
    description:
      'Run JavaScript online in an isolated browser environment. Try template literals, inspect values with console.log and save drafts locally.',
    example: `const language = "JavaScript"
console.log(\`Hello, \${language}!\`)`,
  },
  kotlin: {
    name: 'Kotlin',
    description:
      'Compile Kotlin to JavaScript with K2 and run it in your browser. Edit the main function and use println to see the result.',
    example: `fun main() {
    println("Hello, Kotlin!")
}`,
  },
  lua: {
    name: 'Lua',
    description:
      'Run Lua scripts online with Wasmoon. Try the print example and experiment with tables and functions in your browser.',
    example: `print("Hello, Lua!")`,
  },
  php: {
    name: 'PHP',
    description:
      'Run PHP online with PHP.wasm. Start with an echo statement and check the output in your browser without setting up a web server.',
    example: `<?php
echo "Hello, PHP!\\n";`,
  },
  python: {
    name: 'Python',
    description:
      'Write and run Python online with Pyodide. Try the print example, import a module and see the result in the terminal without installing Python.',
    example: `print("Hello, Python!")`,
  },
  ruby: {
    name: 'Ruby',
    description:
      'Run Ruby online with CRuby on WebAssembly. Edit the puts example and experiment with strings and blocks in your browser.',
    example: `puts "Hello, Ruby!"`,
  },
  rust: {
    name: 'Rust',
    description:
      'Run Rust online with Miri in your browser. Try the println! macro in a main function and experiment with ownership and borrowing.',
    example: `fn main() {
    println!("Hello, Rust!");
}`,
  },
  swift: {
    name: 'Swift',
    description:
      'Compile and run Swift online with WebAssembly. Try a print statement and experiment with Swift strings and functions in your browser.',
    example: `print("Hello, Swift!")`,
  },
  typescript: {
    name: 'TypeScript',
    description:
      'Write and run TypeScript online with type suggestions. Edit a typed variable, then run the JavaScript that Sucrase produces in your browser.',
    example: `const language: string = "TypeScript"
console.log(\`Hello, \${language}!\`)`,
  },
}

export type LanguageId = keyof typeof languages
export const languageIds = Object.keys(languages) as LanguageId[]
