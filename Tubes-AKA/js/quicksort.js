const QuickSortModule = (function () {
  function createComparator(mode, criterion, direction) {
    const dir = direction === "asc" ? 1 : -1;

    if (mode === "node") {
      if (criterion === "degree") {
        return function (a, b) {
          const diff = a.degree - b.degree;
          // Jika jumlah follower sama, rapikan berdasarkan ID agar unik
          return (diff !== 0 ? diff : a.id - b.id) * dir;
        };
      }
      return function (a, b) {
        return (a.id - b.id) * dir;
      };
    }

    // Mode relasi pertemanan (edge)
    if (criterion === "degree") {
      return function (a, b) {
        if (a.degree !== b.degree) return (a.degree - b.degree) * dir;
        if (a.u !== b.u) return (a.u - b.u) * dir;
        return (a.v - b.v) * dir;
      };
    }

    return function (a, b) {
      if (a.u !== b.u) return (a.u - b.u) * dir;
      return (a.v - b.v) * dir;
    };
  }

  function swap(arr, i, j, stats) {
    if (i === j) return;
    const temp = arr[i];
    arr[i] = arr[j];
    arr[j] = temp;
    stats.swaps++;
  }

  function chooseMedianOfThree(arr, low, high, comparator, stats) {
    const mid = Math.floor((low + high) / 2);

    stats.comparisons++;
    if (comparator(arr[mid], arr[low]) < 0) {
      swap(arr, low, mid, stats);
    }

    stats.comparisons++;
    if (comparator(arr[high], arr[low]) < 0) {
      swap(arr, low, high, stats);
    }

    stats.comparisons++;
    if (comparator(arr[mid], arr[high]) < 0) {
      swap(arr, mid, high, stats);
    }
    // Setelah tiga langkah di atas, nilai median berada di indeks high
  }

  function partition(arr, low, high, comparator, pivotStrategy, stats) {
    if (pivotStrategy === "median3" && high - low >= 2) {
      chooseMedianOfThree(arr, low, high, comparator, stats);
    }

    const pivotValue = arr[high];
    let i = low - 1;

    for (let j = low; j < high; j++) {
      stats.comparisons++;
      if (comparator(arr[j], pivotValue) <= 0) {
        i++;
        swap(arr, i, j, stats);
      }
    }

    swap(arr, i + 1, high, stats);
    return i + 1;
  }

  function isSorted(arr, comparator) {
    for (let i = 0; i < arr.length - 1; i++) {
      if (comparator(arr[i], arr[i + 1]) > 0) {
        return false;
      }
    }
    return true;
  }

  function runRecursive(inputArr, comparator, pivotStrategy) {
    const arr = inputArr.slice();
    const stats = {
      comparisons: 0,
      swaps: 0,
      maxStack: 0
    };

    let status = "ok";
    let errorMessage = "";
    const startTime = performance.now();

    function quickSortRec(low, high, depth) {
      if (depth > stats.maxStack) {
        stats.maxStack = depth;
      }

      if (low < high) {
        const pivotIndex = partition(
          arr,
          low,
          high,
          comparator,
          pivotStrategy,
          stats
        );
        quickSortRec(low, pivotIndex - 1, depth + 1);
        quickSortRec(pivotIndex + 1, high, depth + 1);
      }
    }

    try {
      if (arr.length > 0) {
        quickSortRec(0, arr.length - 1, 1);
      }
    } catch (err) {
      // Menangkap error bila batas Call Stack browser habis (Stack Overflow)
      if (err instanceof RangeError) {
        status = "overflow";
        errorMessage = "Stack Overflow (batas call stack terlampaui)";
      } else {
        throw err;
      }
    }

    const timeMs = performance.now() - startTime;
    const valid = status === "ok" ? isSorted(arr, comparator) : false;

    return {
      name: "Rekursif",
      status: status,
      errorMessage: errorMessage,
      timeMs: timeMs,
      comparisons: stats.comparisons,
      swaps: stats.swaps,
      maxStack: stats.maxStack,
      isValid: valid,
      sortedArray: status === "ok" ? arr : []
    };
  }

  function runIterative(inputArr, comparator, pivotStrategy) {
    const arr = inputArr.slice();
    const stats = {
      comparisons: 0,
      swaps: 0,
      maxStack: 0
    };

    const startTime = performance.now();

    if (arr.length > 1) {
      // Stack menyimpan pasangan indeks secara rata: [low1, high1, low2, high2, ...]
      const stack = [];
      stack.push(0);
      stack.push(arr.length - 1);
      stats.maxStack = 1;

      while (stack.length > 0) {
        // Ambil batas indeks paling atas (LIFO: Last In, First Out)
        const high = stack.pop();
        const low = stack.pop();

        const pivotIndex = partition(
          arr,
          low,
          high,
          comparator,
          pivotStrategy,
          stats
        );

        // Jika sisi kiri pivot masih punya lebih dari 1 elemen, simpan ke stack
        if (pivotIndex - 1 > low) {
          stack.push(low);
          stack.push(pivotIndex - 1);
        }

        // Jika sisi kanan pivot masih punya lebih dari 1 elemen, simpan ke stack
        if (pivotIndex + 1 < high) {
          stack.push(pivotIndex + 1);
          stack.push(high);
        }

        // Setiap pasangan (low, high) terhitung 1 tingkat kedalaman stack
        const currentDepth = stack.length / 2;
        if (currentDepth > stats.maxStack) {
          stats.maxStack = currentDepth;
        }
      }
    }

    const timeMs = performance.now() - startTime;
    const valid = isSorted(arr, comparator);

    return {
      name: "Iteratif",
      status: "ok",
      errorMessage: "",
      timeMs: timeMs,
      comparisons: stats.comparisons,
      swaps: stats.swaps,
      maxStack: stats.maxStack,
      isValid: valid,
      sortedArray: arr
    };
  }

  return {
    createComparator: createComparator,
    runRecursive: runRecursive,
    runIterative: runIterative
  };
})();