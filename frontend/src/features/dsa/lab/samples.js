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
  {
    id: "reverse-linked-list",
    name: "Reverse linked list",
    code: `class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def reverse_list(head):
    prev = None
    curr = head
    while curr is not None:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev

head = Node(1, Node(2, Node(3, Node(4))))
rev = reverse_list(head)
`,
  },
  {
    id: "detect-cycle",
    name: "Detect cycle (slow/fast)",
    code: `class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def has_cycle(head):
    slow = head
    fast = head
    while fast is not None and fast.next is not None:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

n1 = Node(1)
n2 = Node(2)
n3 = Node(3)
n4 = Node(4)
n1.next = n2
n2.next = n3
n3.next = n4
n4.next = n2
found = has_cycle(n1)
`,
  },
  {
    id: "bst-insert-inorder",
    name: "BST insert + inorder",
    code: `class TreeNode:
    def __init__(self, val):
        self.val = val
        self.left = None
        self.right = None

def insert(root, val):
    if root is None:
        return TreeNode(val)
    if val < root.val:
        root.left = insert(root.left, val)
    else:
        root.right = insert(root.right, val)
    return root

def inorder(node, order):
    if node is None:
        return
    inorder(node.left, order)
    order.append(node.val)
    inorder(node.right, order)

root = None
for x in [5, 3, 7, 2, 4, 8]:
    root = insert(root, x)
order = []
inorder(root, order)
`,
  },
  {
    id: "tree-max-depth",
    name: "Tree max depth (recursive)",
    code: `class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def max_depth(node):
    if node is None:
        return 0
    left_d = max_depth(node.left)
    right_d = max_depth(node.right)
    return 1 + max(left_d, right_d)

root = TreeNode(10, TreeNode(5, TreeNode(2), TreeNode(7)), TreeNode(15, None, TreeNode(20)))
depth = max_depth(root)
`,
  },
];
