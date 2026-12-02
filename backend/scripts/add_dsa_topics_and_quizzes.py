import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
TOPICS_FILE = BASE_DIR / "app" / "data" / "topics.json"
QUIZ_FILE = BASE_DIR / "app" / "data" / "quiz.json"

dsa_topics = [
    {
        "id": "binary-search-tree",
        "name": "Binary Search Tree & AVL Balancing",
        "description": "Interactive 3D spatial representation of hierarchical tree data structures. Explore root nodes, left and right subtrees, recursive traversal pointers, AVL balance factors, and tree rotation pivot mechanics.",
        "discipline": "Data Structures & Algorithms",
        "subfield": "Hierarchical Data Structures",
        "academicLevel": "Undergraduate",
        "tags": [
            "dsa",
            "trees",
            "binary-tree",
            "bst",
            "avl",
            "traversal",
            "recursion",
            "algorithms"
        ],
        "prerequisites": [
            "Binary Search Principle",
            "Pointers & References",
            "Recursive Tree Traversals (Inorder, Preorder, Postorder)"
        ],
        "equationsCovered": [
            "BST Invariant: Left(u) < Key(u) < Right(u)",
            "Search Time Complexity: T(n) = O(log n) (Balanced) / O(n) (Skewed)",
            "Balance Factor: BF(node) = Height(Left) - Height(Right)",
            "AVL Height Bound: h < 1.4404 * log_2(n + 2) - 0.3277"
        ],
        "modelUrl": "/models/binary-search-tree/model.glb",
        "modelFormat": "glb",
        "modelSource": "generated",
        "autoRotate": True,
        "animation": None,
        "parts": [
            {
                "id": "root-node",
                "name": "Root Node (Key = 50)",
                "hotspotPosition": "0.0m 1.2m 0.2m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "root-node",
                "explanation": "The topmost entry point of the binary search tree. In a valid BST, every key in the left subtree is strictly less than 50, and every key in the right subtree is strictly greater.",
                "formulaOrLaw": "BST Invariant: Left(u) < Key(u) < Right(u)"
            },
            {
                "id": "left-child-node",
                "name": "Left Child & Subtree (Key = 30)",
                "hotspotPosition": "-0.9m 0.4m 0.2m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "left-child-node",
                "explanation": "Root of the left subtree containing keys less than the parent root. Branch link establishes pointer indirection in memory.",
                "formulaOrLaw": "Search Recurrence: T(n) = T(n/2) + O(1)"
            },
            {
                "id": "right-child-node",
                "name": "Right Child & Subtree (Key = 70)",
                "hotspotPosition": "0.9m 0.4m 0.2m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "right-child-node",
                "explanation": "Root of the right subtree containing keys greater than the parent root. In an AVL self-balancing tree, balance factors are tracked dynamically across insertions.",
                "formulaOrLaw": "Balance Factor: BF = Height(Left) - Height(Right) in {-1, 0, +1}"
            },
            {
                "id": "leaf-nodes-row",
                "name": "Leaf Nodes & Nil Child Pointers",
                "hotspotPosition": "-0.5m -0.4m 0.2m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "leaf-nodes-row",
                "explanation": "Terminal nodes in the tree hierarchy with null left and right pointers. In an n-node binary tree, exactly n + 1 null pointers exist.",
                "formulaOrLaw": "Null Pointer Theorem: Count(Null) = N_nodes + 1"
            },
            {
                "id": "avl-rotation-pivot",
                "name": "AVL Rotation Pivot & Rebalancing Hub",
                "hotspotPosition": "0.0m 0.4m -0.15m",
                "hotspotNormal": "0m 0m -1m",
                "explodeOffset": None,
                "partNode": "avl-rotation-pivot",
                "explanation": "Dynamic tree rotation mechanism (LL, RR, LR, RL) that restores O(log n) worst-case height bounds by pivoting nodes in O(1) pointer updates.",
                "formulaOrLaw": "AVL Height Bound: h < 1.4404 * log_2(n + 2) - 0.3277"
            }
        ],
        "status": "ready"
    },
    {
        "id": "stack-data-structure",
        "name": "Stack Architecture & Call Frame LIFO",
        "description": "Interactive 3D stack architecture demonstrating Last-In First-Out (LIFO) discipline, push and pop dynamics, stack pointer (ESP/RSP), activation call frames, and memory boundary overflow guard zones.",
        "discipline": "Data Structures & Algorithms",
        "subfield": "Abstract Data Types & Call Frames",
        "academicLevel": "Undergraduate",
        "tags": [
            "dsa",
            "stack",
            "lifo",
            "call-stack",
            "push-pop",
            "recursion",
            "memory-management"
        ],
        "prerequisites": [
            "LIFO Discipline",
            "Function Call Callbacks & Activation Records",
            "Memory Segmentation (Stack vs Heap)"
        ],
        "equationsCovered": [
            "Push / Pop Time: T = O(1)",
            "Top Element Access: S[top] = O(1)",
            "Stack Depth Limit: Depth_max = StackSize / FrameSize",
            "Push: RSP <- RSP - 8; Pop: RSP <- RSP + 8"
        ],
        "modelUrl": "/models/stack-data-structure/model.glb",
        "modelFormat": "glb",
        "modelSource": "generated",
        "autoRotate": True,
        "animation": None,
        "parts": [
            {
                "id": "stack-base-pointer",
                "name": "Base Pointer (RBP / Call Frame Origin)",
                "hotspotPosition": "0.0m -0.7m 0.45m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "stack-base-pointer",
                "explanation": "Hardware register maintaining the base address of the current stack frame, allowing local variables and incoming parameters to be referenced via fixed offsets.",
                "formulaOrLaw": "Local Var Address: [RBP - offset]"
            },
            {
                "id": "intermediate-frames",
                "name": "Intermediate Call Frames (Function Call Chain)",
                "hotspotPosition": "0.0m -0.1m 0.45m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "intermediate-frames",
                "explanation": "Contiguous activation records containing saved return addresses, caller-saved registers, and local stack allocations for nested function calls.",
                "formulaOrLaw": "Activation Frame Size: S_frame = sum(sizeof(locals)) + 16-byte alignment"
            },
            {
                "id": "active-top-frame",
                "name": "Active Top Frame (Current Execution Context)",
                "hotspotPosition": "0.0m 0.44m 0.45m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "active-top-frame",
                "explanation": "The most recently pushed element on the stack obeying the LIFO (Last-In, First-Out) discipline. The only frame whose registers and local scope are actively executing.",
                "formulaOrLaw": "LIFO Rule: Pop() returns element from most recent Push()"
            },
            {
                "id": "stack-pointer-register",
                "name": "Stack Pointer Register (RSP / Top Indicator)",
                "hotspotPosition": "0.0m 0.95m 0.25m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "stack-pointer-register",
                "explanation": "Hardware CPU register pointing directly to the topmost allocated byte in the stack segment. Decrements on push and increments on pop in descending stacks.",
                "formulaOrLaw": "Push: RSP <- RSP - 8; Pop: RSP <- RSP + 8"
            },
            {
                "id": "stack-overflow-guard",
                "name": "Stack Guard Page & Boundary Canary",
                "hotspotPosition": "0.0m 1.48m 0.45m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "stack-overflow-guard",
                "explanation": "An unmapped virtual memory page placed directly past the allocated stack limit. Any recursive stack exhaustion triggers an immediate hardware MMU page fault (SIGSEGV).",
                "formulaOrLaw": "Stack Depth Limit: Depth_max = StackSize / FrameSize"
            }
        ],
        "status": "ready"
    },
    {
        "id": "queue-data-structure",
        "name": "Circular Ring Queue & FIFO Buffer",
        "description": "Interactive 3D model of a circular ring buffer queue implementing First-In First-Out (FIFO) semantics with modular wrap-around indexing, front dequeue head, rear enqueue tail, and lock-free thread synchronizers.",
        "discipline": "Data Structures & Algorithms",
        "subfield": "Sequential Buffers & Concurrency Primitives",
        "academicLevel": "Undergraduate",
        "tags": [
            "dsa",
            "queue",
            "fifo",
            "circular-buffer",
            "ring-buffer",
            "enqueue-dequeue",
            "sliding-window"
        ],
        "prerequisites": [
            "FIFO Scheduling Discipline",
            "Modulo Arithmetic (Index Wrap)",
            "Producer-Consumer Pattern"
        ],
        "equationsCovered": [
            "Enqueue Index: Rear = (Rear + 1) mod Capacity",
            "Dequeue Index: Front = (Front + 1) mod Capacity",
            "Queue Occupancy: Count = (Rear - Front + Capacity) mod Capacity",
            "Enqueue / Dequeue Complexity: O(1)"
        ],
        "modelUrl": "/models/queue-data-structure/model.glb",
        "modelFormat": "glb",
        "modelSource": "generated",
        "autoRotate": True,
        "animation": None,
        "parts": [
            {
                "id": "ring-buffer-slots",
                "name": "Contiguous Ring Buffer Storage Slots",
                "hotspotPosition": "0.71m 0.15m 0.71m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "ring-buffer-slots",
                "explanation": "A fixed-capacity array structured logically into a continuous ring where memory is reused continuously without requiring O(N) array shifts upon dequeue.",
                "formulaOrLaw": "Queue Capacity: N_slots = 8 elements"
            },
            {
                "id": "queue-front-pointer",
                "name": "Front Dequeue Pointer (Head)",
                "hotspotPosition": "0.0m 0.65m 1.0m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "queue-front-pointer",
                "explanation": "Index pointer tracking the oldest enqueued element waiting to be consumed. Dequeue operations extract this element and advance the pointer in O(1) time.",
                "formulaOrLaw": "Dequeue: Front = (Front + 1) mod Capacity"
            },
            {
                "id": "queue-rear-pointer",
                "name": "Rear Enqueue Pointer (Tail)",
                "hotspotPosition": "-0.71m 0.65m -0.71m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "queue-rear-pointer",
                "explanation": "Index pointer tracking the insertion slot for the next incoming data item. Enqueue writes payload to array[Rear] and advances the tail in O(1) time.",
                "formulaOrLaw": "Enqueue: Rear = (Rear + 1) mod Capacity"
            },
            {
                "id": "modulo-wrap-seam",
                "name": "Modulo Arithmetic Wrap-Around Seam",
                "hotspotPosition": "0.95m 0.2m -0.38m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "modulo-wrap-seam",
                "explanation": "The boundary where array index N-1 seamlessly wraps back to 0 via modular arithmetic, achieving circular indexing in flat contiguous memory.",
                "formulaOrLaw": "Wrap Condition: Next_Index = (Current_Index + 1) % Capacity"
            },
            {
                "id": "queue-capacity-sentinel",
                "name": "Capacity Sentinel & Lock-Free Sync Hub",
                "hotspotPosition": "0.0m 0.35m 0.0m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "queue-capacity-sentinel",
                "explanation": "State tracker distinguishing queue full from queue empty conditions when Front == Rear. Can be implemented using a size counter or reserving 1 slot.",
                "formulaOrLaw": "Occupancy: Size = (Rear - Front + Capacity) mod Capacity"
            }
        ],
        "status": "ready"
    },
    {
        "id": "array-data-structure",
        "name": "Contiguous Array & Dynamic Vector Growth",
        "description": "Interactive 3D visualizer of contiguous memory allocation, random index access calculation, cache-line spatial locality, and geometric amortized doubling during dynamic array capacity resizes.",
        "discipline": "Data Structures & Algorithms",
        "subfield": "Linear Memory Storage & Amortized Vector Expansion",
        "academicLevel": "Undergraduate",
        "tags": [
            "dsa",
            "array",
            "dynamic-array",
            "vector",
            "cache-locality",
            "amortized-analysis",
            "memory-offset"
        ],
        "prerequisites": [
            "Contiguous Memory Addressing",
            "Pointer Arithmetic",
            "Amortized Complexity Analysis"
        ],
        "equationsCovered": [
            "Element Address: Addr(A[i]) = Base + i * sizeof(DataType)",
            "Random Access Time: O(1)",
            "Amortized Push-Back Time: O(1) amortized via 2x growth",
            "Spatial Locality Hit Rate: Hit_ratio = (B - 1) / B"
        ],
        "modelUrl": "/models/array-data-structure/model.glb",
        "modelFormat": "glb",
        "modelSource": "generated",
        "autoRotate": True,
        "animation": None,
        "parts": [
            {
                "id": "base-address-pointer",
                "name": "Base Address Register (Pointer to A[0])",
                "hotspotPosition": "-1.2m 0.35m 0.25m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "base-address-pointer",
                "explanation": "The starting hardware memory address allocated for the array. All subsequent element lookups are computed as direct constant-time mathematical offsets from this base.",
                "formulaOrLaw": "Base Pointer: Addr(A[0]) = 0x7FFE00"
            },
            {
                "id": "contiguous-data-cells",
                "name": "Contiguous Indexed Data Cells (A[1]..A[3])",
                "hotspotPosition": "0.0m 0.35m 0.25m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "contiguous-data-cells",
                "explanation": "Consecutive memory blocks arranged in adjacent memory bytes without gaps, ensuring O(1) random access indexing and maximal CPU hardware prefetcher efficiency.",
                "formulaOrLaw": "Random Access Time: T(1) = O(1)"
            },
            {
                "id": "offset-arithmetic-unit",
                "name": "Offset Addressing Arithmetic Unit",
                "hotspotPosition": "-0.3m -0.15m 0.35m",
                "hotspotNormal": "0m 0m 1m",
                "explodeOffset": None,
                "partNode": "offset-arithmetic-unit",
                "explanation": "Hardware address translation mechanism computing effective memory address in a single CPU instruction cycle using scaled-index addressing (Base + Index * Scale).",
                "formulaOrLaw": "Effective Address: Addr(A[i]) = Base + (i * sizeof(Element))"
            },
            {
                "id": "vector-capacity-reserve",
                "name": "Vector Capacity Reserve & Doubling Buffer",
                "hotspotPosition": "1.5m 0.35m 0.25m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "vector-capacity-reserve",
                "explanation": "Pre-allocated spare memory beyond the vector's current logical length. When full, dynamic arrays reallocate with a geometric growth factor of 2x.",
                "formulaOrLaw": "Amortized Push-Back: sum(2^i) / N <= 3 -> O(1) Amortized"
            },
            {
                "id": "cache-line-window",
                "name": "64-Byte CPU Cache Line Chunk Window",
                "hotspotPosition": "-0.3m 0.6m 0.2m",
                "hotspotNormal": "0m 1m 0m",
                "explodeOffset": None,
                "partNode": "cache-line-window",
                "explanation": "When accessing A[0], the L1/L2 cache controller fetches the surrounding 64-byte aligned block, granting subsequent sequential accesses (A[1], A[2], A[3]) near-instant L1 hits.",
                "formulaOrLaw": "Spatial Locality Hit Rate: Hit_ratio = (B - 1) / B where B = LineSize / ElementSize"
            }
        ],
        "status": "ready"
    }
]

dsa_quizzes = {
    "binary-search-tree": {
        "topicId": "binary-search-tree",
        "questions": [
            {
                "id": "bst-q1",
                "question": "What is the worst-case time complexity of searching for an element in an un-balanced Binary Search Tree (BST) with N nodes, and under what condition does it occur?",
                "options": [
                    "O(N), occurring when keys are inserted in sorted order, degenerating the tree into a linked list",
                    "O(log N), occurring in all BSTs regardless of insertion order",
                    "O(1), occurring when the root node contains an even key",
                    "O(N log N), occurring during postorder traversal"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "Without self-balancing rotations, inserting monotonically increasing or decreasing keys degrades the BST into a linear skew chain of depth N, resulting in O(N) search."
            },
            {
                "id": "bst-q2",
                "question": "In an AVL self-balancing tree, what balance factor BF(node) = Height(Left) - Height(Right) triggers an automatic tree rotation?",
                "options": [
                    "BF = 0",
                    "BF = +1 or -1",
                    "BF >= +2 or BF <= -2",
                    "BF = +0.5"
                ],
                "correctAnswerIndex": 2,
                "engineeringExplanation": "AVL trees enforce the invariant that balance factors must strictly belong to {-1, 0, +1}. Any insertion or deletion causing |BF| >= 2 immediately triggers a single or double rotation."
            },
            {
                "id": "bst-q3",
                "question": "Which tree traversal order visits keys of a Binary Search Tree in strictly non-decreasing sorted order?",
                "options": [
                    "Inorder traversal (Left, Root, Right)",
                    "Preorder traversal (Root, Left, Right)",
                    "Postorder traversal (Left, Right, Root)",
                    "Level-order BFS traversal"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "By BST definition, Left < Root < Right. Visiting Left subtree first, then Root, then Right subtree recursively yields the keys in sorted order."
            }
        ]
    },
    "stack-data-structure": {
        "topicId": "stack-data-structure",
        "questions": [
            {
                "id": "stk-q1",
                "question": "Why does evaluating nested parentheses or recursive function call returns strictly require a Stack rather than a Queue?",
                "options": [
                    "Stacks enforce Last-In First-Out (LIFO), which naturally matches nested hierarchical scopes where the most recently opened scope must close first",
                    "Stacks consume half the memory of queues on x86 architectures",
                    "Queues cannot store memory pointers",
                    "Stacks support O(log N) random access indexing"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "LIFO semantics guarantee that the most recent activation context or opened delimiter is always at the top of the stack and processed first."
            },
            {
                "id": "stk-q2",
                "question": "In modern x86-64 calling conventions (System V AMD64), how does the RSP register change when executing a 'PUSH %RAX' instruction?",
                "options": [
                    "RSP is decremented by 8 bytes (since the stack grows downward toward lower memory addresses)",
                    "RSP is incremented by 8 bytes",
                    "RSP remains unchanged and RBP is modified instead",
                    "RSP is shifted left by 3 bits"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "On x86 architectures, the call stack grows downward towards lower virtual memory addresses. Pushing a 64-bit value decrements RSP by 8 and writes the value."
            },
            {
                "id": "stk-q3",
                "question": "What is the primary function of a Virtual Memory Stack Guard Page in operating systems?",
                "options": [
                    "An inaccessible, unmapped page placed past the stack limit to trigger an immediate hardware MMU fault (SIGSEGV) upon deep recursive stack overflow",
                    "A cache memory line that speeds up push and pop instructions",
                    "A hardware register that stores function return values",
                    "A software buffer that converts recursive calls into iterative loops"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "When execution attempts to write beyond the allocated stack limit, touching the guard page triggers a page fault exception, preventing corruption of adjacent memory segments."
            }
        ]
    },
    "queue-data-structure": {
        "topicId": "queue-data-structure",
        "questions": [
            {
                "id": "que-q1",
                "question": "In a circular ring buffer array of capacity C, why is the next enqueue index calculated as Rear = (Rear + 1) % C rather than simple increment Rear = Rear + 1?",
                "options": [
                    "Modular arithmetic wraps the pointer back to index 0 when it reaches the end, reusing freed slots without shifting array elements",
                    "Modulo operations execute faster than integer addition in CPU ALUs",
                    "It prevents elements from being overwritten during dequeue",
                    "It sorts the incoming elements in descending order"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "In flat linear arrays, repeatedly enqueuing and dequeuing moves pointers to the right. Circular modulo wrapping reclaims earlier deallocated slots in O(1) time without O(N) array shifts."
            },
            {
                "id": "que-q2",
                "question": "When using a circular array of size N where Front == Rear signifies an empty queue, how can a 'queue full' condition be distinguished without an auxiliary counter?",
                "options": [
                    "By reserving one empty slot, so the queue is declared full when (Rear + 1) % N == Front",
                    "By checking if the array contains negative numbers",
                    "By resetting Front to 0 on every insertion",
                    "Full and empty states cannot be distinguished in circular buffers"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "Reserving one sentinel slot ensures that when full, (Rear + 1) % N == Front, while Front == Rear uniquely identifies an empty buffer."
            },
            {
                "id": "que-q3",
                "question": "What makes circular queues ideal for operating system I/O buffers and network packet ring drivers (e.g., Linux AF_PACKET / ring buffer)?",
                "options": [
                    "Both enqueue and dequeue operate in strictly deterministic O(1) time and support lock-free Single-Producer Single-Consumer (SPSC) concurrency",
                    "They allow arbitrary random access lookups in O(1) time",
                    "They compress data packets automatically",
                    "They eliminate the need for CPU cache lines"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "SPSC ring buffers allow the producer to update the tail and the consumer to update the head concurrently using memory barriers without acquiring mutex locks."
            }
        ]
    },
    "array-data-structure": {
        "topicId": "array-data-structure",
        "questions": [
            {
                "id": "arr-q1",
                "question": "Why does accessing an element A[i] in a contiguous array require only O(1) constant time?",
                "options": [
                    "The memory address is computed directly via simple arithmetic: Address = Base + (i * ElementSize), without traversing intermediate pointers",
                    "Arrays use hash tables internally to index elements",
                    "The CPU stores all array elements in dedicated registers",
                    "Array indexing uses binary search on memory addresses"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "Because memory is allocated in an unbroken contiguous sequence, the offset calculation requires only a multiply-add instruction executed in a single CPU cycle."
            },
            {
                "id": "arr-q2",
                "question": "In dynamic array implementations (such as C++ std::vector or Python list), why is geometric capacity expansion (e.g., doubling capacity by 2x) preferred over arithmetic growth (+10 slots)?",
                "options": [
                    "Geometric growth guarantees an amortized time complexity of O(1) per push_back, whereas arithmetic growth degrades to O(N)",
                    "Geometric growth uses less total memory than arithmetic growth",
                    "Operating systems only allow allocations in powers of two",
                    "Arithmetic growth causes CPU cache invalidation on every read"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "With 2x doubling, reallocating N elements costs N + N/2 + N/4 + ... < 2N total copies across all insertions, yielding an amortized cost of O(1) per insertion."
            },
            {
                "id": "arr-q3",
                "question": "How does contiguous array memory layout improve real-world execution performance compared to linked lists?",
                "options": [
                    "Contiguous layout maximizes spatial locality, allowing CPU hardware prefetchers to load entire 64-byte cache lines and minimize expensive DRAM cache misses",
                    "Arrays avoid memory alignment restrictions",
                    "Arrays run at higher clock speeds than linked lists",
                    "Arrays do not require RAM allocations"
                ],
                "correctAnswerIndex": 0,
                "engineeringExplanation": "Modern CPUs fetch data in 64-byte cache lines. Traversing adjacent elements in an array accesses data already loaded in high-speed L1/L2 cache, while pointer-chasing in linked lists causes frequent DRAM misses."
            }
        ]
    }
}

def update_topics_and_quizzes():
    # 1. Update topics.json
    with open(TOPICS_FILE, "r", encoding="utf-8") as f:
        topics_json = json.load(f)

    existing_ids = {t["id"] for t in topics_json.get("topics", [])}
    added_topics = 0
    for topic in dsa_topics:
        if topic["id"] not in existing_ids:
            topics_json["topics"].append(topic)
            added_topics += 1
            print(f"Added topic '{topic['id']}' to topics.json")
        else:
            print(f"Topic '{topic['id']}' already present, skipping.")

    with open(TOPICS_FILE, "w", encoding="utf-8") as f:
        json.dump(topics_json, f, indent=2)
    print(f"Total topics now: {len(topics_json['topics'])} (added {added_topics})")

    # 2. Update quiz.json
    with open(QUIZ_FILE, "r", encoding="utf-8") as f:
        quiz_json = json.load(f)

    quizzes_dict = quiz_json.get("quizzes", {})
    added_quizzes = 0
    for t_id, q_data in dsa_quizzes.items():
        if t_id not in quizzes_dict:
            quizzes_dict[t_id] = q_data
            added_quizzes += 1
            print(f"Added quiz for '{t_id}' to quiz.json")
        else:
            print(f"Quiz for '{t_id}' already present, skipping.")

    quiz_json["quizzes"] = quizzes_dict
    with open(QUIZ_FILE, "w", encoding="utf-8") as f:
        json.dump(quiz_json, f, indent=4)
    print(f"Total quizzes now: {len(quizzes_dict)} (added {added_quizzes})")

if __name__ == "__main__":
    update_topics_and_quizzes()
