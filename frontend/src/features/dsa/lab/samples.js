export const DSA_SAMPLES = [
  {
    id: "binary-search",
    name: "Binary Search",
    code: `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

result = binary_search([1, 3, 5, 7, 9, 11], 7)
`,
    bench: {
      setup: "arr = list(range(n)); target = -1",
      call: "binary_search(arr, target)",
      sizes: [16, 64, 256, 1024, 4096, 16384],
      worstCaseNote: "Target -1 is absent, forcing the full search depth.",
    },
  },
  {
    id: "linear-search",
    name: "Linear Search",
    code: `def linear_search(arr, target):
    for i in range(len(arr)):
        if arr[i] == target:
            return i
    return -1

result = linear_search([1, 3, 5, 7, 9, 11], 7)
`,
    bench: {
      setup: "arr = list(range(n)); target = -1",
      call: "linear_search(arr, target)",
      sizes: [16, 64, 256, 1024, 4096],
      worstCaseNote: "Target -1 scans every element.",
    },
  },
  {
    id: "buggy-binary-search",
    name: "Buggy Binary Search",
    code: `def binary_search(arr, target):
    lo, hi = 0, len(arr)
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

result = binary_search([1, 3, 5, 7, 9, 11], 100)
`,
  },
  {
    id: "fibonacci-naive",
    name: "Fibonacci (naive)",
    code: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

result = fib(5)
`,
    bench: {
      setup: "",
      call: "fib(n)",
      sizes: [5, 8, 10, 12, 14, 16, 18, 20],
      worstCaseNote: "Each call branches into two smaller recursive calls.",
    },
  },
  {
    id: "fibonacci-memo",
    name: "Fibonacci (memo with dict)",
    code: `memo = {}

def fib(n):
    if n in memo:
        return memo[n]
    if n <= 1:
        return n
    memo[n] = fib(n - 1) + fib(n - 2)
    return memo[n]

result = fib(5)
`,
  },
  {
    id: "factorial",
    name: "Factorial",
    code: `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

result = factorial(5)
`,
  },
  {
    id: "bubble-sort",
    name: "Bubble Sort",
    code: `def bubble_sort(arr):
    n = len(arr)
    for i in range(n):
        for j in range(0, n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
    return arr

result = bubble_sort([64, 34, 25, 12, 22, 11])
`,
    bench: {
      setup: "arr = list(range(n, 0, -1))",
      call: "bubble_sort(arr)",
      sizes: [8, 16, 32, 64, 128, 192],
      worstCaseNote: "Reverse-sorted input triggers maximum swaps.",
    },
  },
];
