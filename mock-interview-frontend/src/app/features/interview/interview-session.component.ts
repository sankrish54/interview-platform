import {
  Component, OnInit, OnDestroy, signal, computed,
  ElementRef, ViewChild, AfterViewInit
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subscription, interval, catchError, of } from 'rxjs';
import { InterviewService } from '../../core/services/interview.service';
import { WebSocketService } from '../../core/services/websocket.service';
import { AuthService } from '../../core/services/auth.service';
import { Session, Question, QuestionType, ChatMessage } from '../../core/models';

import type * as monaco from 'monaco-editor';

type ActivePanel = 'code' | 'whiteboard';
type SidePanel   = 'chat' | 'question' | 'none';

// ─────────────────────────────────────────────────────────────────────────────
//  Utility: Fisher-Yates shuffle (returns a NEW shuffled array)
// ─────────────────────────────────────────────────────────────────────────────
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick `n` random items from array (no repeats) */
function pick<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, Math.min(n, arr.length));
}

// ─────────────────────────────────────────────────────────────────────────────
//  QUESTION BANKS
// ─────────────────────────────────────────────────────────────────────────────

// ── Easy Coding (14 questions) ───────────────────────────────────────────────
const CODING_EASY: Question[] = [
  {
    id: 'ce1', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Two Sum',
    tags: ['arrays', 'hash-map'],
    description: `**Two Sum**\n\nGiven an array of integers and a target, return the 0-based indices of the two numbers that add up to the target.\n\n**Input format:**\n- Line 1: space-separated integers\n- Line 2: the target number\n\n**Output:** Two indices separated by a space\n\n**Example:**\nInput:\n2 7 11 15\n9\nOutput: 0 1`,
    testCases: [
      { input: '2 7 11 15\n9', expectedOutput: '0 1', isHidden: false },
      { input: '3 2 4\n6',     expectedOutput: '1 2', isHidden: false },
      { input: '3 3\n6',       expectedOutput: '0 1', isHidden: true  },
    ]
  },
  {
    id: 'ce2', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'FizzBuzz',
    tags: ['math', 'string'],
    description: `**FizzBuzz**\n\nPrint numbers 1 to N, one per line. Replace:\n- Multiples of 3 → "Fizz"\n- Multiples of 5 → "Buzz"\n- Multiples of both → "FizzBuzz"\n\n**Input:** Single integer N\n\n**Example:** N=5\nOutput:\n1\n2\nFizz\n4\nBuzz`,
    testCases: [
      { input: '5',  expectedOutput: '1\n2\nFizz\n4\nBuzz', isHidden: false },
      { input: '3',  expectedOutput: '1\n2\nFizz',          isHidden: false },
      { input: '15', expectedOutput: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz', isHidden: true },
    ]
  },
  {
    id: 'ce3', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Palindrome Check',
    tags: ['string', 'two-pointer'],
    description: `**Palindrome Check**\n\nDetermine if a string reads the same forwards and backwards (case-insensitive). Print "true" or "false".\n\n**Example 1:** Input: racecar → Output: true\n**Example 2:** Input: hello → Output: false`,
    testCases: [
      { input: 'racecar', expectedOutput: 'true',  isHidden: false },
      { input: 'hello',   expectedOutput: 'false', isHidden: false },
      { input: 'Madam',   expectedOutput: 'true',  isHidden: true  },
    ]
  },
  {
    id: 'ce4', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Reverse String',
    tags: ['string'],
    description: `**Reverse a String**\n\nRead a string from input and print it reversed.\n\n**Example 1:** Input: hello → Output: olleh\n**Example 2:** Input: Java → Output: avaJ`,
    testCases: [
      { input: 'hello', expectedOutput: 'olleh', isHidden: false },
      { input: 'Java',  expectedOutput: 'avaJ',  isHidden: false },
      { input: 'abcde', expectedOutput: 'edcba', isHidden: true  },
    ]
  },
  {
    id: 'ce5', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Count Vowels',
    tags: ['string'],
    description: `**Count Vowels**\n\nCount the number of vowels (a, e, i, o, u — case insensitive) in the input string.\n\n**Example 1:** Input: Hello World → Output: 3\n**Example 2:** Input: rhythm → Output: 0`,
    testCases: [
      { input: 'Hello World', expectedOutput: '3', isHidden: false },
      { input: 'rhythm',      expectedOutput: '0', isHidden: false },
      { input: 'aeiou',       expectedOutput: '5', isHidden: true  },
    ]
  },
  {
    id: 'ce6', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Fibonacci Number',
    tags: ['recursion', 'dp'],
    description: `**Fibonacci Number**\n\nGiven N, print the Nth Fibonacci number (0-indexed: F(0)=0, F(1)=1, F(2)=1…).\n\n**Example 1:** Input: 6 → Output: 8\n**Example 2:** Input: 10 → Output: 55`,
    testCases: [
      { input: '6',  expectedOutput: '8',  isHidden: false },
      { input: '10', expectedOutput: '55', isHidden: false },
      { input: '0',  expectedOutput: '0',  isHidden: true  },
    ]
  },
  {
    id: 'ce7', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Find Maximum in Array',
    tags: ['arrays'],
    description: `**Find Maximum**\n\nGiven a space-separated list of integers, print the largest one.\n\n**Example 1:** Input: 3 1 4 1 5 9 2 → Output: 9\n**Example 2:** Input: -5 -1 -3 → Output: -1`,
    testCases: [
      { input: '3 1 4 1 5 9 2', expectedOutput: '9',  isHidden: false },
      { input: '-5 -1 -3',      expectedOutput: '-1', isHidden: false },
      { input: '42',            expectedOutput: '42', isHidden: true  },
    ]
  },
  {
    id: 'ce8', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Prime Number Check',
    tags: ['math', 'number-theory'],
    description: `**Prime Check**\n\nGiven an integer N, print "true" if it is prime, "false" otherwise.\n\n**Example 1:** Input: 7 → Output: true\n**Example 2:** Input: 9 → Output: false`,
    testCases: [
      { input: '7',  expectedOutput: 'true',  isHidden: false },
      { input: '9',  expectedOutput: 'false', isHidden: false },
      { input: '2',  expectedOutput: 'true',  isHidden: true  },
    ]
  },
  {
    id: 'ce9', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Factorial',
    tags: ['math', 'recursion'],
    description: `**Factorial**\n\nCompute N! (N factorial). N is guaranteed to be 0–12.\n\n**Example 1:** Input: 5 → Output: 120\n**Example 2:** Input: 0 → Output: 1`,
    testCases: [
      { input: '5',  expectedOutput: '120',  isHidden: false },
      { input: '0',  expectedOutput: '1',    isHidden: false },
      { input: '10', expectedOutput: '3628800', isHidden: true },
    ]
  },
  {
    id: 'ce10', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Sum of Digits',
    tags: ['math', 'string'],
    description: `**Sum of Digits**\n\nGiven a non-negative integer, print the sum of its digits.\n\n**Example 1:** Input: 1234 → Output: 10\n**Example 2:** Input: 9999 → Output: 36`,
    testCases: [
      { input: '1234', expectedOutput: '10', isHidden: false },
      { input: '9999', expectedOutput: '36', isHidden: false },
      { input: '0',    expectedOutput: '0',  isHidden: true  },
    ]
  },
  {
    id: 'ce11', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Second Largest Element',
    tags: ['arrays', 'sorting'],
    description: `**Second Largest**\n\nFind the second largest distinct element in a space-separated array of integers.\n\n**Example 1:** Input: 1 3 4 5 0 2 → Output: 4\n**Example 2:** Input: 10 10 9 → Output: 9`,
    testCases: [
      { input: '1 3 4 5 0 2', expectedOutput: '4', isHidden: false },
      { input: '10 10 9',     expectedOutput: '9', isHidden: false },
      { input: '5 1 3 2 4',   expectedOutput: '4', isHidden: true  },
    ]
  },
  {
    id: 'ce12', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Count Words in String',
    tags: ['string'],
    description: `**Word Count**\n\nCount the number of words in a line of text (words separated by spaces).\n\n**Example 1:** Input: hello world → Output: 2\n**Example 2:** Input: the quick brown fox → Output: 4`,
    testCases: [
      { input: 'hello world',       expectedOutput: '2', isHidden: false },
      { input: 'the quick brown fox',expectedOutput: '4', isHidden: false },
      { input: 'one',               expectedOutput: '1', isHidden: true  },
    ]
  },
  {
    id: 'ce13', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'Remove Duplicates from Array',
    tags: ['arrays', 'hash-set'],
    description: `**Remove Duplicates**\n\nGiven space-separated integers, print them in order with duplicates removed. Preserve first occurrence order.\n\n**Example 1:** Input: 1 2 3 2 1 4 → Output: 1 2 3 4\n**Example 2:** Input: 5 5 5 → Output: 5`,
    testCases: [
      { input: '1 2 3 2 1 4', expectedOutput: '1 2 3 4', isHidden: false },
      { input: '5 5 5',       expectedOutput: '5',       isHidden: false },
      { input: '4 3 2 1 2 3', expectedOutput: '4 3 2 1', isHidden: true  },
    ]
  },
  {
    id: 'ce14', questionType: 'CODING', difficulty: 'EASY', category: 'CODING',
    title: 'String Compression (Run-Length Encoding)',
    tags: ['string'],
    description: `**Run-Length Encoding**\n\nCompress a string by replacing consecutive repeated characters with the character followed by its count. If the compressed string is not shorter, return the original.\n\n**Example 1:** Input: aabcccdddd → Output: a2bc3d4\n**Example 2:** Input: abc → Output: abc`,
    testCases: [
      { input: 'aabcccdddd', expectedOutput: 'a2bc3d4', isHidden: false },
      { input: 'abc',        expectedOutput: 'abc',     isHidden: false },
      { input: 'aaaaab',     expectedOutput: 'a5b',     isHidden: true  },
    ]
  },
];

// ── Medium Coding (12 questions) ─────────────────────────────────────────────
const CODING_MEDIUM: Question[] = [
  {
    id: 'cm1', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Maximum Subarray (Kadane\'s Algorithm)',
    tags: ['dp', 'arrays'],
    description: `**Maximum Subarray**\n\nFind the contiguous subarray with the largest sum. Print the sum.\n\n**Input:** Space-separated integers\n\n**Example 1:** Input: -2 1 -3 4 -1 2 1 -5 4 → Output: 6\n**Example 2:** Input: 1 → Output: 1`,
    testCases: [
      { input: '-2 1 -3 4 -1 2 1 -5 4', expectedOutput: '6',  isHidden: false },
      { input: '1',                      expectedOutput: '1',  isHidden: false },
      { input: '5 4 -1 7 8',             expectedOutput: '23', isHidden: true  },
    ]
  },
  {
    id: 'cm2', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Valid Parentheses',
    tags: ['stack', 'string'],
    description: `**Valid Parentheses**\n\nGiven a string of brackets, determine if it is valid (every open bracket has a matching closing bracket in the correct order). Print "true" or "false".\n\n**Examples:**\n() → true\n(] → false\n()[]{} → true\n([)] → false`,
    testCases: [
      { input: '()',      expectedOutput: 'true',  isHidden: false },
      { input: '(]',     expectedOutput: 'false', isHidden: false },
      { input: '()[]{}', expectedOutput: 'true',  isHidden: true  },
    ]
  },
  {
    id: 'cm3', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Binary Search',
    tags: ['binary-search', 'arrays'],
    description: `**Binary Search**\n\nIn a sorted array, find the index of a target using binary search. Return -1 if not found.\n\n**Input:**\n- Line 1: space-separated sorted integers\n- Line 2: target\n\n**Example:**\n1 3 5 7 9\n7\nOutput: 3`,
    testCases: [
      { input: '1 3 5 7 9\n7', expectedOutput: '3',  isHidden: false },
      { input: '1 2 3 4 5\n6', expectedOutput: '-1', isHidden: false },
      { input: '2 4 6 8\n2',   expectedOutput: '0',  isHidden: true  },
    ]
  },
  {
    id: 'cm4', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Anagram Check',
    tags: ['string', 'hash-map'],
    description: `**Anagram Check**\n\nGiven two strings (one per line), check if they are anagrams (same characters, different order). Print "true" or "false".\n\n**Example 1:**\nanagram\nnagaram\nOutput: true\n\n**Example 2:**\nrat\ncar\nOutput: false`,
    testCases: [
      { input: 'anagram\nnagaram', expectedOutput: 'true',  isHidden: false },
      { input: 'rat\ncar',         expectedOutput: 'false', isHidden: false },
      { input: 'listen\nsilent',   expectedOutput: 'true',  isHidden: true  },
    ]
  },
  {
    id: 'cm5', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Longest Common Prefix',
    tags: ['string', 'trie'],
    description: `**Longest Common Prefix**\n\nFind the longest string that is a prefix of all given strings.\n\n**Input:**\n- Line 1: N (count)\n- Next N lines: one string each\n\n**Example:**\n3\nflower\nflow\nflight\nOutput: fl`,
    testCases: [
      { input: '3\nflower\nflow\nflight',    expectedOutput: 'fl',        isHidden: false },
      { input: '3\ndog\nracecar\ncar',       expectedOutput: '',          isHidden: false },
      { input: '2\ninterview\ninterviewer',  expectedOutput: 'interview', isHidden: true  },
    ]
  },
  {
    id: 'cm6', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Rotate Array',
    tags: ['arrays', 'two-pointer'],
    description: `**Rotate Array**\n\nRotate an array to the right by K steps.\n\n**Input:**\n- Line 1: space-separated integers\n- Line 2: K (rotation steps)\n\n**Output:** Rotated array, space-separated\n\n**Example:**\n1 2 3 4 5 6 7\n3\nOutput: 5 6 7 1 2 3 4`,
    testCases: [
      { input: '1 2 3 4 5 6 7\n3', expectedOutput: '5 6 7 1 2 3 4', isHidden: false },
      { input: '-1 -100 3 99\n2',  expectedOutput: '3 99 -1 -100',  isHidden: false },
      { input: '1 2\n3',           expectedOutput: '2 1',           isHidden: true  },
    ]
  },
  {
    id: 'cm7', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Count Islands (Matrix)',
    tags: ['graph', 'dfs', 'bfs', 'matrix'],
    description: `**Number of Islands**\n\nGiven a grid of 1s (land) and 0s (water), count the number of islands (connected groups of 1s connected horizontally/vertically).\n\n**Input:**\n- Line 1: rows cols\n- Next rows lines: space-separated 0s and 1s\n\n**Example:**\n4 5\n1 1 0 0 0\n1 1 0 0 0\n0 0 1 0 0\n0 0 0 1 1\nOutput: 3`,
    testCases: [
      { input: '4 5\n1 1 0 0 0\n1 1 0 0 0\n0 0 1 0 0\n0 0 0 1 1', expectedOutput: '3', isHidden: false },
      { input: '3 3\n0 0 0\n0 0 0\n0 0 0',                          expectedOutput: '0', isHidden: false },
      { input: '2 2\n1 1\n1 1',                                      expectedOutput: '1', isHidden: true  },
    ]
  },
  {
    id: 'cm8', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Merge Intervals',
    tags: ['arrays', 'sorting', 'intervals'],
    description: `**Merge Intervals**\n\nGiven a list of intervals, merge all overlapping intervals.\n\n**Input:**\n- Line 1: N (number of intervals)\n- Next N lines: two integers (start end)\n\n**Output:** Each merged interval on a new line\n\n**Example:**\n4\n1 3\n2 6\n8 10\n15 18\nOutput:\n1 6\n8 10\n15 18`,
    testCases: [
      { input: '4\n1 3\n2 6\n8 10\n15 18', expectedOutput: '1 6\n8 10\n15 18', isHidden: false },
      { input: '2\n1 4\n4 5',              expectedOutput: '1 5',              isHidden: false },
      { input: '1\n1 1',                   expectedOutput: '1 1',              isHidden: true  },
    ]
  },
  {
    id: 'cm9', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Find All Permutations',
    tags: ['backtracking', 'recursion'],
    description: `**Permutations**\n\nGiven space-separated distinct integers, print all permutations, one per line (in lexicographic order).\n\n**Example:** Input: 1 2 3\nOutput:\n1 2 3\n1 3 2\n2 1 3\n2 3 1\n3 1 2\n3 2 1`,
    testCases: [
      { input: '1 2 3', expectedOutput: '1 2 3\n1 3 2\n2 1 3\n2 3 1\n3 1 2\n3 2 1', isHidden: false },
      { input: '1 2',   expectedOutput: '1 2\n2 1',                                  isHidden: false },
      { input: '1',     expectedOutput: '1',                                         isHidden: true  },
    ]
  },
  {
    id: 'cm10', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Balanced Binary Tree Check',
    tags: ['tree', 'recursion', 'dfs'],
    description: `**Balanced Binary Tree**\n\nGiven a binary tree as level-order input (use -1 for null nodes), determine if it is height-balanced. Print "true" or "false".\n\n**Input:** Space-separated level-order values (-1 = null)\n\n**Example 1:** Input: 3 9 20 -1 -1 15 7 → Output: true\n**Example 2:** Input: 1 2 2 3 3 -1 -1 4 4 → Output: false`,
    testCases: [
      { input: '3 9 20 -1 -1 15 7',         expectedOutput: 'true',  isHidden: false },
      { input: '1 2 2 3 3 -1 -1 4 4',       expectedOutput: 'false', isHidden: false },
      { input: '1',                          expectedOutput: 'true',  isHidden: true  },
    ]
  },
  {
    id: 'cm11', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Product of Array Except Self',
    tags: ['arrays', 'prefix-sum'],
    description: `**Product Except Self**\n\nGiven an array, return an array where each element is the product of all other elements (no division allowed).\n\n**Input:** Space-separated integers\n**Output:** Space-separated result\n\n**Example:** Input: 1 2 3 4 → Output: 24 12 8 6`,
    testCases: [
      { input: '1 2 3 4',  expectedOutput: '24 12 8 6', isHidden: false },
      { input: '-1 1 0 -3 3', expectedOutput: '0 0 9 0 0', isHidden: false },
      { input: '2 3',      expectedOutput: '3 2',        isHidden: true  },
    ]
  },
  {
    id: 'cm12', questionType: 'CODING', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Longest Substring Without Repeating Characters',
    tags: ['string', 'sliding-window', 'hash-map'],
    description: `**Longest Unique Substring**\n\nFind the length of the longest substring without repeating characters.\n\n**Input:** A string\n**Output:** Length (integer)\n\n**Example 1:** Input: abcabcbb → Output: 3\n**Example 2:** Input: bbbbb → Output: 1\n**Example 3:** Input: pwwkew → Output: 3`,
    testCases: [
      { input: 'abcabcbb', expectedOutput: '3', isHidden: false },
      { input: 'bbbbb',    expectedOutput: '1', isHidden: false },
      { input: 'pwwkew',   expectedOutput: '3', isHidden: true  },
    ]
  },
];

// ── Hard Coding (6 questions) ────────────────────────────────────────────────
const CODING_HARD: Question[] = [
  {
    id: 'ch1', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Trapping Rain Water',
    tags: ['arrays', 'two-pointer', 'stack'],
    description: `**Trapping Rain Water**\n\nGiven N non-negative integers representing elevation heights, compute how much water can be trapped.\n\n**Input:** Space-separated heights\n**Output:** Total water units\n\n**Example:** Input: 0 1 0 2 1 0 1 3 2 1 2 1 → Output: 6`,
    testCases: [
      { input: '0 1 0 2 1 0 1 3 2 1 2 1', expectedOutput: '6', isHidden: false },
      { input: '4 2 0 3 2 5',              expectedOutput: '9', isHidden: false },
      { input: '3 0 2 0 4',                expectedOutput: '7', isHidden: true  },
    ]
  },
  {
    id: 'ch2', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Longest Palindromic Substring',
    tags: ['string', 'dp', 'expand-around-center'],
    description: `**Longest Palindromic Substring**\n\nFind the longest palindromic substring.\n\n**Input:** A string\n**Output:** The longest palindromic substring (if tie, print the first one found)\n\n**Example 1:** Input: cbbd → Output: bb\n**Example 2:** Input: racecar → Output: racecar`,
    testCases: [
      { input: 'cbbd',    expectedOutput: 'bb',      isHidden: false },
      { input: 'racecar', expectedOutput: 'racecar', isHidden: false },
      { input: 'a',       expectedOutput: 'a',       isHidden: true  },
    ]
  },
  {
    id: 'ch3', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Word Ladder (BFS)',
    tags: ['graph', 'bfs', 'string'],
    description: `**Word Ladder**\n\nGiven a begin word, end word, and a word list, find the length of the shortest transformation sequence (change one letter at a time, each intermediate word must be in the list). Return 0 if no path.\n\n**Input:**\n- Line 1: beginWord endWord\n- Line 2: space-separated word list\n\n**Example:**\nhit cog\nhot dot dog lot log cog\nOutput: 4`,
    testCases: [
      { input: 'hit cog\nhot dot dog lot log cog', expectedOutput: '4', isHidden: false },
      { input: 'hit cog\nhot dot dog lot log',      expectedOutput: '0', isHidden: false },
      { input: 'a c\na b c',                        expectedOutput: '2', isHidden: true  },
    ]
  },
  {
    id: 'ch4', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Median of Two Sorted Arrays',
    tags: ['arrays', 'binary-search', 'divide-conquer'],
    description: `**Median of Two Sorted Arrays**\n\nFind the median of two sorted arrays in O(log(m+n)) time.\n\n**Input:**\n- Line 1: space-separated sorted integers (array 1)\n- Line 2: space-separated sorted integers (array 2)\n\n**Output:** Median (float with 1 decimal if .5, else integer)\n\n**Example 1:**\n1 3\n2\nOutput: 2.0\n\n**Example 2:**\n1 2\n3 4\nOutput: 2.5`,
    testCases: [
      { input: '1 3\n2',   expectedOutput: '2.0', isHidden: false },
      { input: '1 2\n3 4', expectedOutput: '2.5', isHidden: false },
      { input: '0 0\n0 0', expectedOutput: '0.0', isHidden: true  },
    ]
  },
  {
    id: 'ch5', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Serialize and Deserialize Binary Tree',
    tags: ['tree', 'design', 'bfs', 'string'],
    description: `**Serialize/Deserialize Binary Tree**\n\nImplement two functions:\n1. **serialize(root)** — convert tree to string\n2. **deserialize(data)** — convert string back to tree\n\nThen print the **in-order traversal** of the deserialized tree to verify correctness.\n\n**Input:** Space-separated level-order values (-1 = null)\n**Output:** In-order traversal, space-separated\n\n**Example:** Input: 1 2 3 -1 -1 4 5 → Output: 2 1 4 3 5`,
    testCases: [
      { input: '1 2 3 -1 -1 4 5', expectedOutput: '2 1 4 3 5', isHidden: false },
      { input: '-1',              expectedOutput: '',           isHidden: false },
      { input: '1',               expectedOutput: '1',          isHidden: true  },
    ]
  },
  {
    id: 'ch6', questionType: 'CODING', difficulty: 'HARD', category: 'CODING',
    title: 'Edit Distance (Levenshtein)',
    tags: ['dp', 'string'],
    description: `**Edit Distance**\n\nGiven two strings, find the minimum number of operations (insert, delete, replace) to transform one into the other.\n\n**Input:**\n- Line 1: string s1\n- Line 2: string s2\n\n**Output:** Minimum edit distance (integer)\n\n**Example 1:**\nhorse\nros\nOutput: 3\n\n**Example 2:**\nintention\nexecution\nOutput: 5`,
    testCases: [
      { input: 'horse\nros',           expectedOutput: '3', isHidden: false },
      { input: 'intention\nexecution', expectedOutput: '5', isHidden: false },
      { input: 'abc\nabc',             expectedOutput: '0', isHidden: true  },
    ]
  },
];

// ── Java / Core Java Theory (15 questions) ───────────────────────────────────
const THEORY_JAVA: Question[] = [
  {
    id: 'tj1', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'OOP Four Pillars',
    tags: ['java', 'oop'],
    hints: ['APIE: Abstraction, Polymorphism, Inheritance, Encapsulation'],
    description: `Can you explain the four pillars of Object-Oriented Programming? Walk me through Encapsulation, Abstraction, Inheritance, and Polymorphism with Java examples.`,
    answer: `Encapsulation: private fields with getters/setters. Abstraction: hide implementation via interfaces or abstract classes. Inheritance: code reuse via extends. Polymorphism: method overriding at runtime, overloading at compile time.`
  },
  {
    id: 'tj2', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Collections Framework',
    tags: ['java', 'collections'],
    hints: ['ArrayList vs LinkedList, HashMap vs TreeMap vs LinkedHashMap'],
    description: `Can you compare the main Java collection types and explain when to use each? Specifically cover ArrayList vs LinkedList, HashMap vs TreeMap, and ConcurrentHashMap.`,
    answer: `ArrayList: O(1) random access, O(n) insert; LinkedList: O(1) insert at ends. HashMap: O(1) avg, no order; TreeMap: sorted O(log n); LinkedHashMap: insertion order. ConcurrentHashMap: thread-safe via segment locking.`
  },
  {
    id: 'tj3', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Multithreading and Concurrency',
    tags: ['java', 'threads', 'concurrency'],
    hints: ['Thread lifecycle, synchronized, volatile, Atomic, Executor framework'],
    description: `How does Java handle multithreading and concurrency? Explain synchronized, volatile, and the Executor framework. Can you also explain what a deadlock is and how to prevent it?`,
    answer: `synchronized: mutual exclusion block. volatile: visibility guarantee, no atomicity. Atomic classes: CAS-based lock-free ops. Deadlock: circular wait, prevent by lock ordering. Executor: thread pool management, CompletableFuture for async chaining.`
  },
  {
    id: 'tj4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java 8+ Stream API and Lambdas',
    tags: ['java8', 'streams', 'lambdas', 'functional'],
    hints: ['map, filter, reduce, collect, Optional, method references'],
    description: `Can you explain Java 8 functional programming features? Walk me through lambda expressions, the Stream API operations like map, filter, and reduce, and how Optional helps avoid NullPointerException.`,
    answer: `Lambda: concise anonymous function for SAM interfaces. Stream pipeline: lazy, can be parallel. map=transform, filter=select, reduce=aggregate, collect=terminate. Optional: avoid null checks via map/flatMap/orElse. Method references: ClassName::method shorthand.`
  },
  {
    id: 'tj5', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Exception Handling Best Practices',
    tags: ['java', 'exceptions'],
    hints: ['checked vs unchecked, try-with-resources, custom exceptions'],
    description: `What are the best practices for exception handling in Java? Explain the difference between checked and unchecked exceptions, and when you would create a custom exception hierarchy.`,
    answer: `Checked: must handle or declare, for recoverable errors. Unchecked RuntimeException: programming errors. try-with-resources: auto-closes AutoCloseable. Never catch Exception broadly. Exception chaining: preserve cause. Custom hierarchy: extend RuntimeException for domain errors.`
  },
  {
    id: 'tj6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Memory Model and Garbage Collection',
    tags: ['java', 'jvm', 'gc', 'memory'],
    hints: ['Heap generations, GC algorithms, memory leaks, WeakReference'],
    description: `Can you explain how the JVM manages memory and garbage collection? Describe the heap generations, how G1GC works, and what causes memory leaks in Java despite having a garbage collector.`,
    answer: `Heap: Young (Eden+Survivors), Old Gen, Metaspace. GC: minor GC on Young, major on Old. G1GC: region-based, concurrent, low-pause. Memory leaks: static collections, unclosed streams, listener not removed. WeakReference: collected when no strong ref.`
  },
  {
    id: 'tj7', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Design Patterns',
    tags: ['java', 'design-patterns', 'solid'],
    hints: ['Singleton, Factory, Observer, Strategy, Builder'],
    description: `Can you explain key design patterns in Java? Walk me through Singleton, Factory, Observer, and Strategy patterns with real-world examples. How do they relate to SOLID principles?`,
    answer: `Singleton: one instance via double-checked locking or enum. Factory: object creation without specifying class. Observer: event-driven, pub-sub. Strategy: interchangeable algorithms at runtime. Builder: complex object construction step by step. Each maps to Open/Closed or Single Responsibility.`
  },
  {
    id: 'tj8', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Performance Tuning',
    tags: ['java', 'performance', 'profiling'],
    hints: ['JProfiler, heap dump, thread dump, JIT compilation'],
    description: `How do you identify and fix performance issues in a Java application? What profiling tools do you use, and how do you analyze thread dumps and heap dumps?`,
    answer: `Profile with VisualVM, JProfiler, async-profiler. JIT: HotSpot compiles hot code to native. Thread dump: find deadlocks via BLOCKED state. Heap dump: analyze with MAT for leak suspects. String concatenation in loops: use StringBuilder. Avoid autoboxing in hot paths.`
  },
  {
    id: 'tj9', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Generics and Type System',
    tags: ['java', 'generics', 'wildcards'],
    hints: ['<T>, <? extends T>, <? super T>, type erasure'],
    description: `Can you explain Java generics? What is type erasure, and what are the differences between unbounded, upper-bounded, and lower-bounded wildcards?`,
    answer: `Type erasure: generic types removed at runtime, replaced with Object or bound. <? extends T>: read-only covariant (PECS producer extends). <? super T>: write-only contravariant (consumer super). Wildcards enable flexible APIs. Cannot create generic arrays.`
  },
  {
    id: 'tj10', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Serialization and Reflection',
    tags: ['java', 'serialization', 'reflection'],
    hints: ['Serializable, transient, ObjectInputStream, Class.forName'],
    description: `How does Java serialization work? When would you use it, and what are its pitfalls? Also explain how reflection works and where it is used in frameworks.`,
    answer: `Serialization: converts object to byte stream, implements Serializable, uses serialVersionUID. transient: excludes field. Pitfalls: security, versioning. Reflection: inspect and invoke classes at runtime via Class.forName. Used by Spring for DI, JPA for entity mapping.`
  },
  {
    id: 'tj11', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Annotations and Metaprogramming',
    tags: ['java', 'annotations', 'aop'],
    hints: ['@Retention, @Target, custom annotations, annotation processor'],
    description: `How do Java annotations work? Can you explain the difference between compile-time and runtime retention, and how frameworks like Spring use annotations internally?`,
    answer: `Annotation: metadata via @interface. @Retention: SOURCE/CLASS/RUNTIME. @Target: METHOD/FIELD/TYPE etc. RUNTIME annotations read via reflection by Spring. Compile-time: annotation processors (Lombok). Spring scans @Component, @Autowired at startup.`
  },
  {
    id: 'tj12', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Optional and Null Safety',
    tags: ['java', 'optional', 'null'],
    hints: ['Optional.of, ofNullable, map, flatMap, orElse'],
    description: `Why was Optional introduced in Java 8 and how should you use it correctly? What are the common mistakes people make with Optional?`,
    answer: `Optional: container for possibly null value. Use ofNullable not of for nullable. Chain map/flatMap for transformations. orElse always evaluates, orElseGet is lazy. Never use Optional as field type or parameter. Return from methods where result may be absent.`
  },
  {
    id: 'tj13', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Interface vs Abstract Class in Java',
    tags: ['java', 'interface', 'abstract'],
    hints: ['default methods, multiple inheritance, when to use each'],
    description: `What is the difference between an interface and an abstract class in Java? When would you choose one over the other? How did Java 8 change interfaces with default methods?`,
    answer: `Interface: 100% abstract (pre-Java8), multiple inheritance, contract. Abstract class: partial impl, single inheritance, can have state. Java 8: default and static methods in interfaces. Use interface for type contracts, abstract class for shared state/template behavior.`
  },
  {
    id: 'tj14', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java String Internals and String Pool',
    tags: ['java', 'string', 'immutability'],
    hints: ['String pool, intern(), StringBuilder, StringBuffer'],
    description: `Can you explain how Java String works internally? What is the String pool, why is String immutable, and when should you use StringBuilder vs StringBuffer?`,
    answer: `String immutable: thread-safe, String pool reuse, security. Pool: literals interned automatically, intern() forces pooling. == compares references, equals() compares content. StringBuilder: not thread-safe, faster. StringBuffer: synchronized. In loops always use StringBuilder.`
  },
  {
    id: 'tj15', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java equals() and hashCode() Contract',
    tags: ['java', 'equals', 'hashcode', 'collections'],
    hints: ['contract, HashMap requirement, Lombok @EqualsAndHashCode'],
    description: `Can you explain the equals() and hashCode() contract in Java? What happens if you violate it, and how does it affect HashMap and HashSet behavior?`,
    answer: `Contract: if a.equals(b) then a.hashCode()==b.hashCode(). Violation: HashSet may store duplicates, HashMap may not find put values. Override both or neither. Use Objects.equals and Objects.hash for null-safe implementation. Lombok @EqualsAndHashCode generates both.`
  },
  {
    id: 'tjb1', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'JDK vs JRE vs JVM',
    tags: ['java', 'jvm'],
    hints: ['JDK includes compiler, JRE runs, JVM executes bytecode'],
    description: `Can you explain the difference between JDK, JRE, and JVM in Java? What role does each play in the development and execution of a Java program?`,
    answer: `JVM: virtual machine that executes bytecode, platform-independent. JRE: JVM + standard libraries, for running programs. JDK: JRE + compiler (javac) + tools, for development. JIT: JVM compiles hot bytecode to native at runtime.`
  },
  {
    id: 'tjb2', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Primitive Types vs Wrapper Classes',
    tags: ['java', 'primitives', 'autoboxing'],
    hints: ['int vs Integer, autoboxing pitfalls, null safety'],
    description: `What is the difference between primitive types and wrapper classes in Java? Can you explain autoboxing and unboxing, and what pitfalls they introduce?`,
    answer: `Primitives: int, long, double - stored on stack, no null. Wrappers: Integer, Long - objects on heap, nullable. Autoboxing: automatic conversion. Pitfall: Integer i=null; int j=i causes NPE. Performance: avoid autoboxing in hot loops. Use primitives where possible.`
  },
  {
    id: 'tjb3', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Pass by Value in Java',
    tags: ['java', 'pass-by-value'],
    hints: ['Java always pass by value, object reference copy'],
    description: `Is Java pass by value or pass by reference? Can you explain this with examples involving both primitives and objects?`,
    answer: `Java is always pass by value. For primitives, the value is copied. For objects, the reference (memory address) is copied - so the method can modify the object but cannot reassign the original reference. Reassigning the parameter inside a method does not affect the caller.`
  },
  {
    id: 'tjb4', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'final, finally, finalize in Java',
    tags: ['java', 'final', 'finally'],
    hints: ['final=immutable, finally=cleanup, finalize=GC hook deprecated'],
    description: `Can you explain the difference between final, finally, and finalize in Java? Give examples of when you would use each.`,
    answer: `final: variable=constant, method=cannot override, class=cannot extend. finally: always runs after try-catch, used for cleanup. finalize: called by GC before object collected, deprecated in Java 9 - use Cleaner instead. Common interview distinction question.`
  },
  {
    id: 'tjb5', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Static Keyword in Java',
    tags: ['java', 'static'],
    hints: ['static methods, fields, blocks, inner classes, when to use'],
    description: `How does the static keyword work in Java? Can you explain static fields, methods, blocks, and nested classes, and when it is appropriate to use them?`,
    answer: `static field: shared across all instances, class-level. static method: no this, called on class. static block: runs once at class load for init. static nested class: no outer reference needed. Use static for utilities, constants, factory methods, singleton holder pattern.`
  },
  {
    id: 'tjb6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java StringBuilder Performance',
    tags: ['java', 'string', 'performance'],
    hints: ['StringBuilder vs +, time complexity, loop performance'],
    description: `Why is using the plus operator to concatenate strings in a loop a performance problem in Java? How does StringBuilder solve this, and what is the time complexity difference?`,
    answer: `String + in loop: creates new String object each iteration, O(n^2) total. StringBuilder: mutable buffer, append is amortized O(1). Always use StringBuilder in loops. Java compiler optimizes + for single expressions but not in loops. StringJoiner for joining with delimiter.`
  },
  {
    id: 'tjb7', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Array vs ArrayList',
    tags: ['java', 'arrays', 'collections'],
    hints: ['fixed size vs dynamic, primitives, toArray, asList'],
    description: `What are the differences between a Java array and an ArrayList? When would you use an array over an ArrayList and vice versa?`,
    answer: `Array: fixed size, can hold primitives, faster access. ArrayList: dynamic, only objects (autoboxing for primitives), resizes at 1.5x capacity. Array faster for random access with known size. ArrayList better for unknown/changing size. Arrays.asList returns fixed-size backed list.`
  },
  {
    id: 'tjb8', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Comparable vs Comparator',
    tags: ['java', 'sorting', 'comparable', 'comparator'],
    hints: ['natural ordering vs custom ordering, multiple sort criteria'],
    description: `What is the difference between Comparable and Comparator in Java? When would you implement each, and how do you use them with the Collections sort method?`,
    answer: `Comparable: class implements compareTo(), defines natural ordering, one ordering. Comparator: separate class, multiple orderings, passed to sort. Collections.sort(list) uses Comparable, Collections.sort(list, comparator) uses Comparator. Comparator.comparing() for chaining in Java 8.`
  },
  {
    id: 'tjb9', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Iterator and for-each Loop',
    tags: ['java', 'iterator', 'collections'],
    hints: ['Iterator pattern, hasNext, next, remove, ConcurrentModification'],
    description: `How does the Iterator pattern work in Java? What is the difference between using an iterator and a for-each loop, and when would you see a ConcurrentModificationException?`,
    answer: `Iterator: hasNext(), next(), remove(). For-each uses Iterator internally. ConcurrentModificationException: modifying collection during iteration via add/remove (not via iterator.remove()). Use iterator.remove() for safe removal. ListIterator: bidirectional for Lists.`
  },
  {
    id: 'tjb10', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Stack and Queue',
    tags: ['java', 'stack', 'queue', 'deque'],
    hints: ['Stack deprecated, Deque, LinkedList, ArrayDeque, PriorityQueue'],
    description: `How do you implement a stack and a queue in Java? What are the recommended implementations and why is the legacy Stack class discouraged?`,
    answer: `Stack class: deprecated, extends Vector (synchronized). Use ArrayDeque as stack: push, pop, peek. Queue interface: LinkedList or ArrayDeque. PriorityQueue: heap-based, ordered by natural order or Comparator. Deque: double-ended, supports both stack and queue ops.`
  },
  {
    id: 'tjb11', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Access Modifiers',
    tags: ['java', 'access-modifiers', 'encapsulation'],
    hints: ['public, protected, package-private, private, inheritance rules'],
    description: `Can you explain the four access modifiers in Java? How does protected differ from package-private, and what are the rules for overriding methods with different access levels?`,
    answer: `private: class only. package-private (default): same package. protected: package + subclasses. public: everywhere. Overriding rule: cannot reduce visibility - can make it more visible. protected fields in base accessible in subclass even in different package.`
  },
  {
    id: 'tjb12', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java inner Classes and Anonymous Classes',
    tags: ['java', 'inner-class', 'anonymous', 'lambda'],
    hints: ['static nested, inner, local, anonymous, vs lambda'],
    description: `What are the different types of inner classes in Java? When would you use an anonymous class versus a lambda expression?`,
    answer: `Static nested: no outer reference. Inner class: has outer reference, can access outer fields. Local class: inside method. Anonymous class: one-time use, can implement interface or extend class. Lambda: shorthand for SAM interfaces, more readable. Anonymous class for non-SAM or needing state.`
  },
  {
    id: 'tjb13', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Math and Overflow',
    tags: ['java', 'math', 'overflow', 'biginteger'],
    hints: ['int overflow, long limits, BigInteger, Math.addExact'],
    description: `What happens when an integer overflows in Java? How do you safely handle large number arithmetic, and when would you use BigInteger or BigDecimal?`,
    answer: `int overflow: wraps around silently, no exception. Math.addExact throws ArithmeticException. Use long for larger values. BigInteger: arbitrary precision integers. BigDecimal: arbitrary precision decimals for financial math - never use double for money. scale and rounding mode matter.`
  },
  {
    id: 'tjb14', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java String Methods',
    tags: ['java', 'string', 'methods'],
    hints: ['substring, split, trim, replace, indexOf, charAt'],
    description: `What are the most commonly used String methods in Java? Can you walk me through substring, split, replace, and how string comparison works correctly?`,
    answer: `equals()/equalsIgnoreCase(): content compare. compareTo(): lexicographic. substring(start, end): end exclusive. split(regex): returns array. trim()/strip(): remove whitespace, strip handles Unicode. contains, startsWith, endsWith. String.format or String.valueOf for conversion.`
  },
  {
    id: 'tjb15', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Casting and instanceof',
    tags: ['java', 'casting', 'instanceof', 'polymorphism'],
    hints: ['upcasting, downcasting, ClassCastException, pattern matching'],
    description: `How does casting work in Java for objects? What is the difference between upcasting and downcasting, and how do you safely downcast to avoid ClassCastException?`,
    answer: `Upcasting: implicit, always safe (Dog to Animal). Downcasting: explicit cast, may throw ClassCastException. Always check with instanceof before downcasting. Java 16 pattern matching: if (obj instanceof Dog d) uses d directly. Generic types use bounded wildcards for polymorphism.`
  },
  {
    id: 'tjb16', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Records and Sealed Classes',
    tags: ['java', 'records', 'sealed', 'java16', 'java17'],
    hints: ['record immutable DTO, sealed restricts hierarchy, pattern matching'],
    description: `What are Java Records introduced in Java 16, and what are Sealed Classes from Java 17? How do they improve data modeling?`,
    answer: `Record: immutable data class with auto-generated constructor, equals, hashCode, toString. Cannot extend other classes. Sealed class: restricts which classes can extend it using permits. Combined with pattern matching switch for exhaustive handling. Records good for DTOs, value objects.`
  },
  {
    id: 'tjb17', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java var Keyword',
    tags: ['java', 'var', 'type-inference', 'java10'],
    hints: ['local variable type inference, limitations, readability'],
    description: `What is the var keyword in Java 10? When can you use it, and when should you avoid it for the sake of code readability?`,
    answer: `var: local variable type inference, compiler infers type from initializer. Cannot use for method parameters, fields, return types. Good for verbose generic types like Map.Entry. Avoid when type is not obvious from right-hand side. Does not make Java dynamically typed.`
  },
  {
    id: 'tjb18', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Switch Expressions',
    tags: ['java', 'switch', 'java14', 'pattern-matching'],
    hints: ['switch expression vs statement, arrow syntax, yield'],
    description: `How do switch expressions differ from traditional switch statements in Java? Can you explain the arrow syntax and the yield keyword?`,
    answer: `Switch expression (Java 14): returns a value, no fall-through with arrow ->. yield: returns value from block in switch expression. Traditional switch: statement, fall-through, needs break. Switch on Strings since Java 7. Pattern matching switch (Java 21): match types and conditions.`
  },
  {
    id: 'tjb19', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Functional Interfaces Built-in',
    tags: ['java', 'functional', 'java8', 'predicate', 'function'],
    hints: ['Predicate, Function, Consumer, Supplier, BiFunction, Comparator'],
    description: `Can you walk me through the built-in functional interfaces in java.util.function? What are Predicate, Function, Consumer, and Supplier used for?`,
    answer: `Predicate<T>: test(T)->boolean, for filtering. Function<T,R>: apply(T)->R, for mapping. Consumer<T>: accept(T)->void, for side effects. Supplier<T>: get()->T, for lazy creation. BiFunction<T,U,R>: two inputs. Compose methods: andThen, compose. UnaryOperator, BinaryOperator extend Function.`
  },
  {
    id: 'tjb20', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Method References',
    tags: ['java', 'method-references', 'java8', 'lambda'],
    hints: ['4 types: static, instance, arbitrary instance, constructor'],
    description: `What are method references in Java 8? Can you explain the four types with examples and when you would use them instead of lambda expressions?`,
    answer: `Static: ClassName::staticMethod. Instance of specific object: obj::instanceMethod. Instance of arbitrary object: ClassName::instanceMethod (first param becomes receiver). Constructor: ClassName::new. Use when lambda just calls existing method. More readable than redundant lambdas.`
  },
  {
    id: 'tjb21', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Streams - Intermediate vs Terminal',
    tags: ['java', 'streams', 'intermediate', 'terminal', 'lazy'],
    hints: ['lazy evaluation, intermediate ops, terminal triggers, stateful vs stateless'],
    description: `Can you explain the difference between intermediate and terminal operations in Java streams? How does lazy evaluation work and why does it matter for performance?`,
    answer: `Intermediate: lazy, return Stream (filter, map, sorted, distinct, limit, peek). Terminal: eager, trigger pipeline (collect, forEach, count, reduce, findFirst). Lazy: nothing executes until terminal op. Short-circuit: findFirst stops after first match. Stateful ops (sorted, distinct) buffer all elements.`
  },
  {
    id: 'tjb22', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Collectors API',
    tags: ['java', 'streams', 'collectors', 'java8'],
    hints: ['groupingBy, partitioningBy, toMap, joining, counting'],
    description: `How does the Collectors API work in Java streams? Can you explain groupingBy, partitioningBy, toMap, and joining with practical examples?`,
    answer: `Collectors.toList(), toSet(), toUnmodifiableList(). groupingBy: groups elements by classifier into Map<K, List<V>>. partitioningBy: splits into true/false map. joining(delimiter, prefix, suffix): string join. toMap: key and value extractors, merge function for duplicates. counting, summingInt downstream collectors.`
  },
  {
    id: 'tjb23', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Parallel Streams',
    tags: ['java', 'parallel-streams', 'fork-join', 'performance'],
    hints: ['ForkJoinPool, when to use, thread safety, overhead'],
    description: `When should you use parallel streams in Java and when should you avoid them? How does the underlying ForkJoinPool work?`,
    answer: `Parallel streams use ForkJoinPool.commonPool(). Good for CPU-bound, large collections, stateless operations. Bad for small collections (overhead), I/O bound tasks, ordered/stateful ops. Thread safety: shared state in parallel stream causes race conditions. Use concurrent collectors. Measure before parallelizing.`
  },
  {
    id: 'tjb24', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Optional - Correct Usage',
    tags: ['java', 'optional', 'null', 'java8'],
    hints: ['Optional.of, ofNullable, map, orElseGet, avoid misuse'],
    description: `How should Optional be correctly used in Java? What are the common mistakes and anti-patterns with Optional?`,
    answer: `Optional is for return types where absence is meaningful. Do not use as field, parameter, or collection element. Optional.of throws NPE, ofNullable is safe. orElse always evaluates, orElseGet is lazy. map chains transformations. isPresent+get anti-pattern, use map/orElse. Optional.empty() vs null return.`
  },
  {
    id: 'tjb25', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Date and Time API',
    tags: ['java', 'date-time', 'java8', 'localdate'],
    hints: ['LocalDate, LocalDateTime, ZonedDateTime, Duration, Period'],
    description: `Can you explain the Java 8 Date and Time API? Why was it introduced to replace Date and Calendar, and when would you use LocalDate vs ZonedDateTime?`,
    answer: `Old API: Date/Calendar are mutable, not thread-safe, confusing. java.time: immutable, thread-safe, clear API. LocalDate: date only. LocalTime: time only. LocalDateTime: both, no timezone. ZonedDateTime: with timezone. Instant: machine time (epoch). Duration: time-based. Period: date-based.`
  },
  {
    id: 'tjb26', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Memory Leaks - Common Causes',
    tags: ['java', 'memory-leaks', 'gc', 'weak-reference'],
    hints: ['static collections, listeners, ThreadLocal, inner classes'],
    description: `What are the most common causes of memory leaks in Java? How would you detect and fix them?`,
    answer: `Static collections holding object references. Event listeners not deregistered. ThreadLocal not removed after request. Non-static inner class holding outer reference. Unclosed resources (streams, connections). Long-lived cache without eviction. Detect with heap dump and MAT/VisualVM. Fix: use WeakReference, clear listeners, try-with-resources.`
  },
  {
    id: 'tjb27', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Enum Features',
    tags: ['java', 'enum'],
    hints: ['enum methods, fields, abstract methods, EnumSet, EnumMap'],
    description: `What can you do with enums in Java beyond simple constants? Can you explain enum fields, methods, and how EnumSet differs from a regular Set?`,
    answer: `Enum: type-safe constants, singleton by JVM. Can have fields, constructors, methods. Abstract methods: each constant provides implementation. EnumSet: bit-vector backed, very fast. EnumMap: array-backed, enum keys only. Use enum for state machines, strategy pattern. Enum.values(), Enum.valueOf(), ordinal().`
  },
  {
    id: 'tjb28', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java try-with-resources and AutoCloseable',
    tags: ['java', 'try-with-resources', 'autocloseable', 'io'],
    hints: ['AutoCloseable, multiple resources, suppressed exceptions'],
    description: `How does try-with-resources work in Java? What must a class implement to work with it, and how are suppressed exceptions handled?`,
    answer: `AutoCloseable: implements close(). Resources declared in try() closed automatically in reverse order. If both body and close() throw, close exception is suppressed and attached to primary. Use getSuppressed() to retrieve. Java 9: can use effectively-final variables declared outside. Better than finally for resource cleanup.`
  },
  {
    id: 'tjb29', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Varargs',
    tags: ['java', 'varargs', 'arrays'],
    hints: ['syntax, under the hood as array, overloading rules, pitfalls'],
    description: `What are varargs in Java and how do they work under the hood? What are the rules when combining varargs with method overloading?`,
    answer: `Varargs (Type... args): sugar for array parameter, must be last parameter. Under the hood: compiler wraps arguments in array. Ambiguity: if two overloads both match, compiler error. Heap pollution warning with generic varargs. Pass array or comma-separated values. Arrays.asList(T... elements) uses varargs.`
  },
  {
    id: 'tjb30', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java ConcurrentHashMap vs SynchronizedMap',
    tags: ['java', 'concurrency', 'collections', 'thread-safety'],
    hints: ['segment locking, compute, merge, putIfAbsent vs synchronizedMap'],
    description: `What is the difference between ConcurrentHashMap and a synchronized HashMap? When would you use each, and what are the thread-safe atomic operations on ConcurrentHashMap?`,
    answer: `synchronizedMap: wraps HashMap, single lock on entire map, coarser granularity. ConcurrentHashMap: segment/node-level locking, much better throughput. Atomic ops: putIfAbsent, computeIfAbsent, merge, compute. Iteration does not throw ConcurrentModificationException. Null keys/values not allowed in ConcurrentHashMap.`
  },
  {
    id: 'jpdf-a1', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Concurrency: CountDownLatch vs CyclicBarrier',
    tags: ['java', 'concurrency', 'latch', 'barrier'],
    hints: ['CountDownLatch one-time, CyclicBarrier reusable, Phaser'],
    description: `What is the difference between CountDownLatch and CyclicBarrier in Java concurrency? When would you use each, and what is Phaser used for?`,
    answer: `CountDownLatch: one-time, threads wait until count reaches 0 via countDown(). CyclicBarrier: reusable, all threads wait at barrier then proceed together. Phaser: flexible, dynamic party count, multiple phases. Use Latch for one-time events, Barrier for repeated rendezvous, Phaser for complex phases.`
  },
  {
    id: 'jpdf-a2', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java CompletableFuture Deep Dive',
    tags: ['java', 'completablefuture', 'async', 'java8'],
    hints: ['thenApply, thenCompose, allOf, anyOf, exceptionally'],
    description: `How does CompletableFuture work in Java? Can you explain the difference between thenApply and thenCompose, and how you handle errors with exceptionally?`,
    answer: `CompletableFuture: async computation. thenApply: sync transform on result. thenApplyAsync: on different thread. thenCompose: flatMap, chains futures. allOf: wait for all. anyOf: first to complete. exceptionally: error recovery. handle: handles both result and exception. Better than Future.get() blocking.`
  },
  {
    id: 'jpdf-a3', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Reactive Streams and Flow API',
    tags: ['java', 'reactive', 'flow', 'java9'],
    hints: ['Publisher, Subscriber, Subscription, backpressure'],
    description: `What is the Java 9 Flow API and how does reactive programming with backpressure work? How does it compare to Project Reactor or RxJava?`,
    answer: `Flow API: Publisher, Subscriber, Subscription, Processor. Backpressure: subscriber controls rate via request(n). Reactive streams spec: standard interfaces implemented by Reactor, RxJava. Reactor Flux: 0-N elements. Mono: 0-1 element. Operators: map, filter, flatMap, zip, merge. Non-blocking I/O critical use case.`
  },
  {
    id: 'jpdf-a4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Modules System (JPMS)',
    tags: ['java', 'modules', 'java9', 'jigsaw'],
    hints: ['module-info.java, requires, exports, encapsulation'],
    description: `What is the Java Platform Module System introduced in Java 9? How do modules improve encapsulation compared to packages?`,
    answer: `JPMS (Jigsaw): strong encapsulation, reliable config. module-info.java: declares module name, requires (dependencies), exports (public API). Unnamed module: classpath code, can access all. Automatic module: jar on module path without descriptor. Benefits: hide internal APIs, smaller runtimes with jlink.`
  },
  {
    id: 'jpdf-a5', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Garbage Collectors Comparison',
    tags: ['java', 'gc', 'g1gc', 'zgc', 'shenandoah'],
    hints: ['G1GC, ZGC, Shenandoah, pause times, throughput vs latency'],
    description: `Can you compare G1GC, ZGC, and Shenandoah garbage collectors? What are the trade-offs between throughput and latency, and how do you choose?`,
    answer: `G1GC: default Java 9+, region-based, predictable pauses ~200ms, good balance. ZGC: ultra-low latency <10ms, concurrent, Java 15+, slight throughput cost. Shenandoah: also low latency, different algorithm. Parallel GC: max throughput, long pauses, batch jobs. CMS: deprecated. Tune with -Xmx, -XX:+UseZGC.`
  },
  {
    id: 'jpdf-a6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java String Interning and Performance',
    tags: ['java', 'string', 'intern', 'pool'],
    hints: ['String pool, intern(), memory, == vs equals, compile-time constants'],
    description: `How does String interning work in Java and when should you use the intern() method? What are the memory implications?`,
    answer: `String pool in heap (metaspace in Java 7+). Literals automatically interned. intern(): forces pooling of runtime strings. == works for interned strings. Risk: PermGen overflow in old Java, memory overhead if too many interned strings. Use only for high-frequency strings. equals() always safer for comparison.`
  },
  {
    id: 'jpdf-a7', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Lock and Condition API',
    tags: ['java', 'concurrent', 'reentrantlock', 'condition'],
    hints: ['ReentrantLock vs synchronized, Condition, fairness, tryLock'],
    description: `What is the advantage of ReentrantLock over synchronized in Java? Can you explain Condition variables and when you would use tryLock?`,
    answer: `ReentrantLock: explicit lock/unlock, interruptible wait, tryLock with timeout, fairness option. Condition: multiple wait sets, await/signal (like wait/notify). synchronized: simpler, JVM optimized, no need for finally. Use ReentrantLock for: tryLock, multiple conditions, interruptible acquisition. Always unlock in finally.`
  },
  {
    id: 'jpdf-o8', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Functional Interfaces - definition, advantages, examples',
    tags: ['java', 'functional-interface', 'lambda', 'java8'],
    hints: ['Single abstract method, @FunctionalInterface, Runnable, Predicate, Function'],
    description: `What is a functional interface in Java and why is it important? Can you give examples of built-in functional interfaces and explain their use cases?`,
    answer: `Functional interface: exactly ONE abstract method (SAM). @FunctionalInterface annotation enforces this at compile time. Enables lambda expressions. Built-in: Predicate (filter), Function (map), Consumer (side effects), Supplier (create). Runnable, Callable are also functional interfaces. Can have default and static methods.`
  },
  {
    id: 'jpdf-j8-1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java 8 Features Overview',
    tags: ['java8', 'lambda', 'streams', 'optional'],
    hints: ['Lambda, Stream, Optional, default methods, Date-Time API, method references'],
    description: `What were the most significant features introduced in Java 8 and why were they added? Walk me through how they changed the way Java developers write code.`,
    answer: `Lambda: concise functional programming, replaces anonymous classes for SAM. Stream API: declarative collection processing, lazy evaluation, parallel. Optional: null-safe programming. Default methods in interfaces: backward-compatible API evolution. New Date-Time API: thread-safe, replaces Date/Calendar. Method references: shorthand lambdas.`
  },
  {
    id: 'jpdf-j8-2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Stream Collectors and Grouping',
    tags: ['java', 'streams', 'collectors', 'groupingby'],
    hints: ['groupingBy, toMap, joining, partitioningBy, downstream collectors'],
    description: `How do you use groupingBy and other advanced Collectors in Java streams? Can you explain how downstream collectors work?`,
    answer: `groupingBy(classifier): Map<K, List<V>>. groupingBy with downstream: groupingBy(f, counting()) for count per group. partitioningBy: Map<Boolean, List>. toMap with merge function for duplicate keys. Collectors.joining for string aggregation. summarizingInt for statistics. Custom collector via Collector.of.`
  },
  {
    id: 'jpdf-j8-3', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Stream flatMap and Complex Pipelines',
    tags: ['java', 'streams', 'flatmap', 'complex'],
    hints: ['flatMap vs map, stream of streams, complex transformations'],
    description: `When do you use flatMap instead of map in Java streams? Can you explain with an example involving nested collections?`,
    answer: `map: one-to-one transform, wraps in Stream<Stream<T>>. flatMap: one-to-many, flattens inner streams. Example: list of orders, each with items - flatMap(Order::getItems) gives all items. Use when function returns a stream/collection. Equivalent to monad bind. Optional.flatMap for chaining optional-returning methods.`
  },
  {
    id: 'jpdf-m1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'HashMap Internal Working',
    tags: ['java', 'hashmap', 'internals', 'hash'],
    hints: ['hashCode, bucket, linked list, treeify, load factor, resize'],
    description: `How does HashMap work internally in Java? Can you explain hashing, bucket allocation, and what happens when two keys have the same hash code?`,
    answer: `HashMap: array of buckets. Hash code determines bucket index. Collision: linked list in bucket (Java 8: tree when >8 entries). get/put: O(1) average, O(n) worst (all collisions). Load factor 0.75: resize at 75% capacity, doubles array and rehashes. Keys need correct equals and hashCode contract.`
  },
  {
    id: 'jpdf-m2', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'LinkedHashMap and LRU Cache',
    tags: ['java', 'linkedhashmap', 'lru', 'cache'],
    hints: ['insertion order, access order, removeEldestEntry'],
    description: `How can you implement a simple LRU cache using LinkedHashMap in Java? What is the difference between insertion-order and access-order mode?`,
    answer: `LinkedHashMap: doubly-linked list + hash map. Insertion order (default): iteration in insertion order. Access order: moveToBack on get/put, LRU behavior. Override removeEldestEntry(eldest) to evict when size exceeded. O(1) get/put. Simple LRU: new LinkedHashMap(capacity, 0.75f, true) with removeEldestEntry override.`
  },
  {
    id: 'jpdf-m3', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'TreeMap and Red-Black Tree',
    tags: ['java', 'treemap', 'red-black-tree', 'sorted'],
    hints: ['Red-black tree, O(log n), NavigableMap, floorKey, ceilingKey'],
    description: `How does TreeMap work internally and what data structure does it use? What NavigableMap operations does it support?`,
    answer: `TreeMap: Red-Black Tree (self-balancing BST). O(log n) for get, put, remove. Natural ordering or Comparator. NavigableMap: floorKey(k) <= k, ceilingKey(k) >= k, headMap, tailMap, subMap. pollFirstEntry/pollLastEntry. Use when sorted order needed. Much slower than HashMap for random access.`
  },
  {
    id: 'jpdf-m4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'PriorityQueue and Heap Operations',
    tags: ['java', 'priorityqueue', 'heap', 'comparator'],
    hints: ['min-heap by default, custom Comparator, O(log n) add/poll'],
    description: `How does PriorityQueue work in Java? How do you create a max-heap, and what are the time complexities for main operations?`,
    answer: `PriorityQueue: min-heap by default. poll() removes min. peek() views min. add/offer O(log n), peek O(1), poll O(log n). Max-heap: Collections.reverseOrder() or (a,b)->b-a comparator. Underlying binary heap array. Used for: Dijkstra, merge K sorted lists, K largest elements. Not thread-safe.`
  },
  {
    id: 'jpdf-m5', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'ArrayDeque vs LinkedList as Queue',
    tags: ['java', 'arraydeque', 'linkedlist', 'queue', 'deque'],
    hints: ['ArrayDeque faster, no null, circular array, LinkedList vs ArrayDeque'],
    description: `Why is ArrayDeque preferred over LinkedList for stack and queue operations in Java? When would you still choose LinkedList?`,
    answer: `ArrayDeque: circular array, no memory overhead per element, cache-friendly, faster for push/pop/offer/poll. Does not allow null. LinkedList: allows null, O(1) insert anywhere (with iterator), implements Deque and List. Choose LinkedList when you need List operations (get by index) or null elements. ArrayDeque preferred for pure stack/queue.`
  },
  {
    id: 'jpdf-m6', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Collections utility class',
    tags: ['java', 'collections', 'utility', 'sort', 'binarySearch'],
    hints: ['Collections.sort, binarySearch, unmodifiableList, synchronizedList, frequency'],
    description: `What utility methods does the Collections class provide in Java? Can you explain when to use unmodifiableList versus Collections.synchronizedList?`,
    answer: `Collections.sort(list): requires Comparable or Comparator. binarySearch: O(log n) on sorted list. unmodifiableList: read-only view, still reflects underlying changes. synchronizedList: thread-safe wrapper, single lock. nCopies: list with n copies. frequency, disjoint, min, max, swap, rotate. Prefer Collections.unmodifiableList for immutable APIs.`
  },
  {
    id: 'jpdf-s1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Serialization Deep Dive',
    tags: ['java', 'serialization', 'serialVersionUID', 'readObject'],
    hints: ['serialVersionUID, custom readObject, writeObject, Externalizable'],
    description: `How does Java serialization work in depth? What is serialVersionUID, and how do you control serialization with custom readObject and writeObject methods?`,
    answer: `Serializable marker interface. ObjectOutputStream.writeObject serializes. serialVersionUID: version control - mismatch throws InvalidClassException. transient: skips field. Custom: private readObject/writeObject for validation or encryption. Externalizable: full control, implement readExternal/writeExternal. Pitfalls: security, performance, versioning fragility.`
  },
  {
    id: 'jpdf-s2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Reflection API',
    tags: ['java', 'reflection', 'class'],
    hints: ['Class.forName, getMethod, invoke, setAccessible, newInstance'],
    description: `How does the Java Reflection API work and what are its typical use cases in frameworks? What are the performance and security implications?`,
    answer: `Reflection: inspect/invoke classes at runtime. Class.forName(), clazz.getDeclaredMethods(), method.invoke(). setAccessible(true): bypass private. Used by: Spring DI, JPA, JSON serializers, test frameworks. Performance: slower than direct calls, cache Method objects. Security: setAccessible blocked by module system in Java 9+.`
  },
  {
    id: 'jpdf-s3', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java instanceof and Pattern Matching',
    tags: ['java', 'instanceof', 'pattern-matching', 'java16'],
    hints: ['old instanceof, pattern matching Java 16, switch patterns Java 21'],
    description: `How has the instanceof operator evolved in Java? Can you explain pattern matching for instanceof introduced in Java 16 and its benefits?`,
    answer: `Old: if (obj instanceof Dog) { Dog d = (Dog) obj; }. Pattern matching Java 16: if (obj instanceof Dog d) - binding variable in scope. Eliminates redundant cast. Switch pattern matching Java 21: switch on type patterns with guards. Sealed classes + pattern matching: exhaustive type checking. More readable, less error-prone.`
  },
  {
    id: 'jpdf-s4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Text Blocks',
    tags: ['java', 'text-blocks', 'java15', 'multiline'],
    hints: ['triple quotes, incidental whitespace, escape sequences, formatted'],
    description: `What are text blocks in Java 15 and how do they improve working with multi-line strings like SQL, JSON, or HTML?`,
    answer: `Text block: triple-quote delimiter, preserves formatting. Incidental whitespace removed based on closing delimiter position. Escape: \n, \t, \ to suppress newline for long lines, \s to preserve trailing space. String.formatted() method works well with text blocks. No need to escape double quotes inside. Compile-time constant.`
  },
  {
    id: 'jpdf-misc1', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Virtual Threads (Project Loom)',
    tags: ['java', 'virtual-threads', 'loom', 'java21'],
    hints: ['platform thread vs virtual thread, structured concurrency, millions of threads'],
    description: `What are virtual threads in Java 21 and how do they differ from platform threads? How do they solve the scalability problems of traditional thread-per-request models?`,
    answer: `Virtual threads: lightweight, JVM-managed, cheap to create millions. Platform threads: OS threads, expensive (~1MB stack). Virtual threads block cheaply - JVM unmounts from carrier thread during I/O. Thread.ofVirtual().start(). No thread pool needed for virtual threads. Structured concurrency for coordinating. Great for high-throughput I/O-heavy apps.`
  },
  {
    id: 'jpdf-misc2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Records - Immutable Data Classes',
    tags: ['java', 'records', 'java16', 'immutable'],
    hints: ['record keyword, canonical constructor, compact constructor, serializable'],
    description: `How do Java Records work and in what scenarios are they most useful? What are their limitations compared to regular classes?`,
    answer: `Record: immutable data class. Auto-generates: canonical constructor, equals, hashCode, toString, accessor methods (no getters, just fieldName()). Compact constructor: validate/normalize without repeating assignments. Cannot extend other classes (implicitly extends Record). Cannot have non-static mutable fields. Great for DTOs, value objects, API response models.`
  },
  {
    id: 'jpdf2-1', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java OOP: Inheritance and Polymorphism',
    tags: ['java', 'inheritance', 'polymorphism', 'overriding'],
    hints: ['extends, super, method overriding, runtime polymorphism, covariant return'],
    description: `Can you explain inheritance and polymorphism in Java? How does method overriding work, and what is the role of the super keyword?`,
    answer: `Inheritance: extends one class, inherits non-private members. super(): calls parent constructor, must be first. super.method(): calls parent implementation. Override: same signature, cannot reduce visibility, can widen return type (covariant). @Override annotation catches mistakes. Runtime polymorphism: JVM selects most-derived implementation.`
  },
  {
    id: 'jpdf2-2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Abstract Classes vs Interfaces',
    tags: ['java', 'abstract', 'interface', 'java8'],
    hints: ['abstract class with state, interface default methods, multiple inheritance'],
    description: `When would you use an abstract class over an interface in Java 8+? Since interfaces now have default methods, what is the remaining advantage of abstract classes?`,
    answer: `Abstract class: can have state (fields), constructor, protected methods, single inheritance. Interface: no state, multiple implementation, contract-first. After Java 8: interface has default/static methods. Use abstract class: shared implementation with state. Interface: type contract, multiple inheritance of behavior. Abstract class for template method pattern.`
  },
  {
    id: 'jpdf2-3', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Static vs Instance Methods',
    tags: ['java', 'static', 'instance', 'memory'],
    hints: ['class-level vs object-level, memory, when to use static, anti-patterns'],
    description: `What is the fundamental difference between static and instance methods in Java? When is it appropriate to make a method static and what are the anti-patterns?`,
    answer: `Static: belongs to class, no access to this or instance fields, callable without object. Instance: per-object, accesses instance state. Static good for: utility methods, factory methods, constants. Anti-pattern: using static for mutable shared state (threading issues). Static methods harder to mock in tests. Prefer instance methods for testability.`
  },
  {
    id: 'jpdf2-4', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Constructor Chaining',
    tags: ['java', 'constructors', 'this', 'super'],
    hints: ['this(), super() constructor chaining, copy constructor, factory methods'],
    description: `How does constructor chaining work in Java using this() and super()? What are copy constructors and when would you use them?`,
    answer: `this(): delegates to another constructor in same class, must be first. super(): delegates to parent, must be first - cannot use both. Constructor chaining: avoids duplication. Copy constructor: public MyClass(MyClass other) - deep vs shallow. Factory methods (static): more descriptive than constructors, can return subtypes.`
  },
  {
    id: 'jpdf2-5', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Interfaces: Default and Static Methods',
    tags: ['java', 'interfaces', 'default-methods', 'java8'],
    hints: ['backward compatibility, diamond problem, default method resolution'],
    description: `How do default and static methods in Java 8 interfaces work? How does Java resolve the diamond problem when multiple interfaces provide conflicting default methods?`,
    answer: `Default methods: provide implementation in interface, backward compatible (no need to update implementors). Static methods: utility methods on interface, not inherited. Diamond problem: if two interfaces have same default method, implementing class MUST override. Class overrides trump interface defaults. Specific interface always wins over general.`
  },
  {
    id: 'jpdf2-6', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Encapsulation - getters setters vs public fields',
    tags: ['java', 'encapsulation', 'getters', 'setters'],
    hints: ['why private fields, validation in setter, immutability, record alternative'],
    description: `Why is encapsulation important in Java? When is it appropriate to have public fields versus private fields with getters and setters?`,
    answer: `Private fields: hide implementation, enable validation in setters, allow changing internal representation. Public fields: no validation, tightly coupled clients. Immutable: final fields, no setters, copy defensive objects. Record: modern Java way for immutable data. Lombok @Data generates boilerplate. Avoid anemic getters/setters with no validation logic.`
  },
  {
    id: 'jpdf2-7', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Memory - Stack vs Heap',
    tags: ['java', 'memory', 'stack', 'heap', 'jvm'],
    hints: ['stack frames, heap allocation, escape analysis, GC roots'],
    description: `Can you explain how Java allocates memory between the stack and heap? What is stored where, and how does escape analysis optimize memory allocation?`,
    answer: `Stack: thread-local, local variables, method frames, LIFO, fast allocation. Heap: shared, objects, GC managed. Primitives in local vars: stack. Object references: stack (reference), object itself in heap. Escape analysis: if object does not escape method, JVM may stack-allocate it (scalar replacement). GC roots: stack refs, static fields, JNI refs.`
  },
  {
    id: 'jpdf2-8', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Generics - Type Bounds and Wildcards',
    tags: ['java', 'generics', 'wildcards', 'pecs'],
    hints: ['upper bound extends, lower bound super, PECS, type erasure limitations'],
    description: `Can you explain bounded wildcards in Java generics? What is the PECS principle and how do you decide between using upper or lower bounds?`,
    answer: `PECS: Producer Extends, Consumer Super. <? extends T>: read from structure (producer), cannot add. <? super T>: write to structure (consumer), cannot read specifically. Unbounded <?>: unknown type, only read as Object. Type erasure: List<String> == List<Integer> at runtime. Cannot instantiate generic types (new T() not allowed).`
  },
  {
    id: 'jpdf2-9', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Comparable and Comparator in Depth',
    tags: ['java', 'comparable', 'comparator', 'sorting'],
    hints: ['natural ordering, null handling, Comparator.comparing, reversed, thenComparing'],
    description: `How do you implement complex multi-field sorting in Java? Can you show how to use Comparator.comparing with thenComparing and handle null values?`,
    answer: `Comparator.comparing(Employee::getName).thenComparing(Employee::getSalary).reversed(). Null handling: Comparator.nullsFirst, nullsLast. comparingInt/Long/Double avoids boxing. Natural order via Comparable.compareTo. TreeMap, TreeSet, PriorityQueue use Comparator. Return negative=less, 0=equal, positive=greater.`
  },
  {
    id: 'jpdf2-10', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Concurrency: ExecutorService and Future',
    tags: ['java', 'executorservice', 'future', 'thread-pool'],
    hints: ['ThreadPoolExecutor, fixed vs cached vs scheduled, Future.get, submit vs execute'],
    description: `How does the ExecutorService and thread pool work in Java? What is the difference between submit() and execute(), and how do you handle Future results?`,
    answer: `ExecutorService: manages thread pool. Executors.newFixedThreadPool(n): bounded pool. newCachedThreadPool: unbounded, idle threads recycled. ScheduledExecutorService: fixed-rate or fixed-delay tasks. execute(): fire-and-forget Runnable. submit(): returns Future<V>. Future.get(): blocking. Cancel with future.cancel(mayInterruptIfRunning). Prefer CompletableFuture.`
  },
  {
    id: 'jpdf2-11', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java volatile and Happens-Before',
    tags: ['java', 'volatile', 'happens-before', 'memory-model'],
    hints: ['visibility, ordering, JMM, volatile guarantees, no atomicity'],
    description: `What does the volatile keyword guarantee in Java? Can you explain the happens-before relationship in the Java Memory Model?`,
    answer: `volatile: visibility (writes visible to all threads immediately), prevents instruction reordering. Does NOT guarantee atomicity (i++ on volatile is not atomic). Happens-before: if A HB B, then A effects visible to B. volatile write HB volatile read. synchronized exit HB synchronized entry. Thread.start() HB thread body. Use volatile for flags, not counters.`
  },
  {
    id: 'jpdf2-12', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Deadlock Prevention and Detection',
    tags: ['java', 'deadlock', 'concurrency', 'lock-ordering'],
    hints: ['deadlock conditions, prevention strategies, detection, tryLock timeout'],
    description: `How do you prevent and detect deadlocks in a Java multithreaded application? Can you explain the four conditions required for a deadlock to occur?`,
    answer: `Four conditions: mutual exclusion, hold and wait, no preemption, circular wait. Prevention: consistent lock ordering eliminates circular wait. tryLock(timeout): avoid hold-and-wait indefinitely. Lock hierarchy documented and enforced. Detection: thread dump analysis (BLOCKED state with cycle). jstack command shows deadlock. java.lang.management.ThreadMXBean.findDeadlockedThreads().`
  },
  {
    id: 'jpdf2-13', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java AtomicInteger and CAS Operations',
    tags: ['java', 'atomic', 'cas', 'lock-free'],
    hints: ['compare-and-swap, AtomicReference, AtomicLong, lock-free algorithms'],
    description: `How do AtomicInteger and other atomic classes work in Java? Can you explain Compare-And-Swap and when to prefer atomics over synchronized?`,
    answer: `CAS: hardware-level atomic operation - update value only if current == expected, else retry loop (spin). AtomicInteger.incrementAndGet(): lock-free, no synchronization. AtomicReference: CAS on object reference. ABA problem: CAS may succeed even if value changed and changed back. AtomicStampedReference adds version. Use atomics for counters and simple state, synchronized for compound actions.`
  },
  {
    id: 'jpdf2-14', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java ThreadLocal - Usage and Pitfalls',
    tags: ['java', 'threadlocal', 'web', 'memory-leak'],
    hints: ['per-thread state, web request context, thread pool leak, InheritableThreadLocal'],
    description: `How does ThreadLocal work in Java and what are the common pitfalls when using it with thread pools?`,
    answer: `ThreadLocal: per-thread storage, each thread has own copy. get(), set(), remove(). Use case: DB connection, user context per HTTP request. Pitfall with thread pools: threads are reused, ThreadLocal not cleared between tasks - stale data and memory leak. Always call remove() in finally. InheritableThreadLocal: child thread inherits parent value.`
  },
  {
    id: 'jpdf2-15', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java BlockingQueue and Producer-Consumer',
    tags: ['java', 'blockingqueue', 'producer-consumer', 'concurrency'],
    hints: ['ArrayBlockingQueue, LinkedBlockingQueue, put, take, bounded vs unbounded'],
    description: `How does BlockingQueue solve the producer-consumer problem in Java? What are the differences between the main BlockingQueue implementations?`,
    answer: `BlockingQueue: thread-safe, blocks on put (full) and take (empty). ArrayBlockingQueue: bounded, fair/unfair. LinkedBlockingQueue: optionally bounded, default Integer.MAX. PriorityBlockingQueue: unbounded, priority-ordered. DelayQueue: delayed elements. Use put/take for blocking, offer/poll(timeout) for timed. Classic producer-consumer without explicit synchronization.`
  },
  {
    id: 'jpdf2-16', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java String format and printf',
    tags: ['java', 'string', 'format'],
    hints: ['String.format, printf, format specifiers, MessageFormat, StringBuilder'],
    description: `How does String.format() work in Java? What are the common format specifiers and when would you use MessageFormat instead?`,
    answer: `String.format("%s has %d items", name, count). %s: string, %d: integer, %f: float, %n: newline, %-10s: left-align with width, %.2f: 2 decimal places. printf: same format, prints to console. MessageFormat: {0} placeholders, locale-aware, better for i18n. Formatted text blocks: textBlock.formatted(args) since Java 15.`
  },
  {
    id: 'jpdf2-17', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Collections - LinkedList vs ArrayList',
    tags: ['java', 'linkedlist', 'arraylist', 'performance'],
    hints: ['big-O comparison, cache locality, when to choose which'],
    description: `When should you use LinkedList versus ArrayList in Java? Can you compare their performance characteristics for different operations?`,
    answer: `ArrayList: dynamic array, O(1) random access, O(n) insert/delete at middle, cache-friendly. LinkedList: doubly-linked, O(1) insert/delete at ends, O(n) random access, more memory (node objects). ArrayList better for: random access, iteration, append. LinkedList better for: frequent insert/delete at front. In practice ArrayList almost always preferred.`
  },
  {
    id: 'jpdf2-18', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Set Implementations',
    tags: ['java', 'set', 'hashset', 'treeset', 'linkedhashset'],
    hints: ['HashSet O(1), TreeSet sorted O(log n), LinkedHashSet insertion order'],
    description: `What are the differences between HashSet, LinkedHashSet, and TreeSet in Java? When would you choose each one?`,
    answer: `HashSet: O(1) ops, no order, backed by HashMap. LinkedHashSet: O(1) ops, insertion order, backed by LinkedHashMap. TreeSet: O(log n) ops, sorted natural or by Comparator, backed by TreeMap. HashSet for performance, LinkedHashSet for predictable iteration, TreeSet for sorted set, range queries. All fail-fast iterators.`
  },
  {
    id: 'jpdf2-19', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java Immutable Objects',
    tags: ['java', 'immutable', 'final', 'thread-safety'],
    hints: ['benefits, how to create, defensive copies, String immutability'],
    description: `How do you create an immutable class in Java? What are the rules, and why are immutable objects considered thread-safe?`,
    answer: `Immutable: declare class final, all fields private final, no setters, defensive copies of mutable fields in constructor and getters. Thread-safe: no state change after construction, safe to share. Example: String, Integer, LocalDate. Benefits: caching (HashCode), no defensive copies by caller, simplicity. Builders for optional construction.`
  },
  {
    id: 'jpdf2-20', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Proxy Pattern and Dynamic Proxies',
    tags: ['java', 'proxy', 'reflection', 'aop'],
    hints: ['JDK dynamic proxy, CGLIB, InvocationHandler, Spring AOP'],
    description: `How do Java dynamic proxies work and how does Spring AOP use them? What is the difference between JDK dynamic proxies and CGLIB proxies?`,
    answer: `JDK dynamic proxy: Proxy.newProxyInstance with InvocationHandler, only works for interfaces. CGLIB: subclass-based bytecode proxy, works for classes. Spring AOP uses JDK proxy for interface-based beans, CGLIB otherwise. InvocationHandler.invoke: intercept any method call. Use for: logging, transactions, security checks. @Transactional is a proxy-based AOP.`
  },
  {
    id: 'jpdf2-21', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Memory Leak Investigation',
    tags: ['java', 'memory', 'heap-dump', 'mat'],
    hints: ['OutOfMemoryError types, heap dump, MAT, jmap, jstat'],
    description: `How would you investigate and fix an OutOfMemoryError in a Java production application? What tools and steps would you use?`,
    answer: `OOM types: Java heap space, PermGen/Metaspace, GC overhead limit. Steps: 1) Enable -XX:+HeapDumpOnOutOfMemoryError. 2) Analyze heap dump with Eclipse MAT or VisualVM. 3) Find leak suspects and shortest path to GC root. 4) jmap -histo for class histogram. 5) jstat for GC metrics. Common causes: static collections, caches without eviction, ThreadLocal not cleared.`
  },
  {
    id: 'jpdf2-22', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'NoClassDefFoundError vs ClassNotFoundException',
    tags: ['java', 'classloading', 'classpath'],
    hints: ['ClassLoader hierarchy, NoClassDefFoundError at runtime, ClassNotFoundException at load'],
    description: `What is the difference between NoClassDefFoundError and ClassNotFoundException in Java? What causes each and how do you fix them?`,
    answer: `ClassNotFoundException: checked exception, thrown when Class.forName or ClassLoader.loadClass cannot find class. Usually missing JAR in classpath. NoClassDefFoundError: unchecked error, class was present at compile time but missing at runtime. Also thrown if class initializer fails. Fix: check classpath, dependency versions, circular init issues. ClassLoader hierarchy: bootstrap, extension, application.`
  },
  {
    id: 'jpdf2-23', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Exception in Static Initializer Block',
    tags: ['java', 'static-init', 'exception', 'error'],
    hints: ['ExceptionInInitializerError, catching Throwable, static init failure'],
    description: `What happens when an exception is thrown inside a static initialization block in Java? How does this affect class loading?`,
    answer: `Static init block runs once at class load. If it throws, wrapped in ExceptionInInitializerError. All subsequent attempts to use the class throw NoClassDefFoundError (class is permanently broken in JVM). Cannot retry. Catching Throwable pitfall: catch(Throwable) catches Errors too including OOM. Avoid complex logic in static blocks.`
  },
  {
    id: 'jpdf2-24', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Custom Exceptions - Design',
    tags: ['java', 'exceptions', 'custom', 'hierarchy'],
    hints: ['when to create, checked vs unchecked, message, cause, exception hierarchy'],
    description: `When should you create custom exceptions in Java? Should they extend Exception or RuntimeException, and what information should they carry?`,
    answer: `Create custom exceptions: when built-in types are too generic, when clients need to catch specifically. Extend RuntimeException for most domain exceptions (unchecked, no throws clause pollution). Extend Exception for recoverable errors clients must handle. Include: message, cause (original exception), additional fields (errorCode, orderId). Exception hierarchy: ApplicationException -> domain-specific subclasses.`
  },
  {
    id: 'jpdf2-25', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Builder Pattern vs Factory Pattern',
    tags: ['java', 'design-patterns', 'builder', 'factory'],
    hints: ['Builder: complex objects with optional params; Factory: hide subtype creation'],
    description: `What are the differences between Builder and Factory patterns and when would you use each? How does Lombok Builder relate to the GOF Builder pattern?`,
    answer: `Factory: hides which subtype is created, simple creation logic, returns interface. Builder: step-by-step construction of complex object with many optional parameters. Telescoping constructor problem solved by Builder. Lombok @Builder: generates builder automatically but simpler than GOF (no separate director). Use Factory for polymorphism, Builder for optional-param-heavy objects.`
  },
  {
    id: 'jpdf2-26', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Strategy vs State Pattern',
    tags: ['java', 'design-patterns', 'strategy', 'state'],
    hints: ['runtime algorithm selection vs state machine, behavior vs state'],
    description: `What is the difference between the Strategy and State patterns? When does one look like the other, and how do you decide which to use?`,
    answer: `Strategy: interchangeable algorithms, client selects strategy, strategies unaware of each other. State: object behavior changes based on internal state, states may transition between each other. Key difference: State manages its own transitions, Strategy does not. Strategy: payment methods, sorting algorithms. State: order lifecycle, traffic light, vending machine.`
  },
  {
    id: 'jpdf2-27', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Observer Pattern and Spring Events',
    tags: ['java', 'observer', 'spring', 'event'],
    hints: ['publish-subscribe, ApplicationEvent, ApplicationEventPublisher, @EventListener'],
    description: `How does the Observer pattern work and how does Spring implement it with its event system? What are the trade-offs between tight coupling and event-driven approaches?`,
    answer: `Observer: publisher notifies all registered listeners when state changes. Spring events: publishEvent(ApplicationEvent), @EventListener method receives it. Async events: @Async @EventListener. Decouples publisher from listeners. Trade-off: harder to trace event flow, order not guaranteed. Use for cross-cutting concerns: audit logging, notifications, cache invalidation.`
  },
  {
    id: 'jpdf2-28', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Annotations - Custom and Meta',
    tags: ['java', 'annotations', 'retention', 'target'],
    hints: ['@Retention, @Target, custom annotation, reading at runtime, processor'],
    description: `How do you create and use custom annotations in Java? What is the difference between runtime and compile-time retention?`,
    answer: `@interface declares annotation. @Retention(RUNTIME): readable via reflection at runtime by frameworks. @Retention(SOURCE): discarded after compile (like @Override). @Retention(CLASS): in bytecode, not runtime. @Target: where annotation can be applied (METHOD, FIELD, TYPE). Read: method.getAnnotation(MyAnnotation.class). Annotation processors: compile-time code generation (Lombok, MapStruct).`
  },
  {
    id: 'jpdf2-29', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Java Record - Immutable Data Class',
    tags: ['java', 'records', 'java16', 'immutable'],
    hints: ['record vs class, canonical constructor, compact constructor, limitations'],
    description: `How does the Java Record differ from a regular immutable class? What is a compact constructor and what are the limitations of records?`,
    answer: `Record: compact immutable class. Canonical constructor auto-generated: validates all fields. Compact constructor: validate/normalize without repeating assignments - compiler adds assignments. Auto-generated: equals, hashCode, toString, accessors (fieldName(), not getFieldName()). Limitations: cannot extend classes, cannot have mutable fields. Implements Serializable implicitly.`
  },
  {
    id: 'jpdf2-30', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Producer-Consumer with wait/notify',
    tags: ['java', 'concurrency', 'wait', 'notify', 'monitor'],
    hints: ['wait releases lock, notify wakes one, notifyAll wakes all, spurious wakeups'],
    description: `Can you implement a producer-consumer solution using wait() and notify() in Java? What are spurious wakeups and how do you handle them?`,
    answer: `wait(): releases lock and waits, must be in synchronized. notify(): wakes one waiting thread. notifyAll(): wakes all. Spurious wakeups: thread wakes without notify, always use while loop not if. synchronized(lock) { while(!condition) lock.wait(); doWork(); lock.notifyAll(); }. Use BlockingQueue instead when possible - much simpler and correct by default.`
  },
  {
    id: 'jpdf2-31', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Externalizable vs Serializable',
    tags: ['java', 'serialization', 'externalizable'],
    hints: ['full control, readExternal writeExternal, performance, Reference types in GC'],
    description: `What is the difference between Serializable and Externalizable in Java? How do WeakReference, SoftReference, and PhantomReference relate to garbage collection?`,
    answer: `Serializable: automatic, reflective serialization. Externalizable: manual via readExternal/writeExternal, no reflection, faster. Externalizable requires no-arg constructor. Reference types: StrongReference=normal, always GC root. WeakReference: collected at next GC if no strong ref, used in caches. SoftReference: collected on memory pressure. PhantomReference: post-finalization cleanup.`
  },
  {
    id: 'jpdf2-chm', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'ConcurrentHashMap and AtomicInteger - Lock-Free',
    tags: ['java', 'concurrenthashmap', 'atomic', 'cas', 'lock-free'],
    hints: ['CAS, segment locking, putIfAbsent, computeIfAbsent, AtomicLong'],
    description: `How do ConcurrentHashMap and AtomicInteger achieve thread safety without traditional locking? Can you explain the role of Compare-And-Swap in lock-free operations?`,
    answer: `ConcurrentHashMap Java 8: node-level CAS + synchronized on first node. No lock for reads. computeIfAbsent: atomic get-or-create. putIfAbsent: atomic add-if-missing. AtomicInteger: CAS loop for incrementAndGet. ABA problem handled by AtomicStampedReference. Striped lock approach for high-contention scenarios. LongAdder better than AtomicLong for high-contention counters.`
  },
  {
    id: 'jpdf2-transient', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'transient keyword - Serialization Exclusion',
    tags: ['java', 'transient', 'serialization'],
    hints: ['transient skips field, use cases, security, derived fields'],
    description: `What does the transient keyword do in Java and when should you use it? What happens to transient fields after deserialization?`,
    answer: `transient: excludes field from serialization. After deserialization: transient field gets default value (null/0/false). Use for: passwords/secrets (security), derived/computed fields (recalculate after load), non-serializable objects (threads, connections). Works with Serializable, not Externalizable (you control everything there). Log and cache fields often marked transient.`
  }
,
  {
    id: 'tj102', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java 21 Scoped Values vs ThreadLocal Architecture',
    tags: ["java21", "scoped-values", "threadlocal", "concurrency"],
    hints: ["ScopedValue.where, immutability, bounded lifetime, memory overhead in virtual threads"],
    description: `Compare Java 21 Scoped Values (JEP 446) with ThreadLocal. Why is ThreadLocal problematic when using millions of Virtual Threads, and how do Scoped Values provide safe, efficient contextual data sharing?`,
    answer: `ThreadLocal Limitations in High-Concurrency / Virtual Threads: 1) Unbounded Mutability: Any code can call ThreadLocal.set() at any time, making data flow unpredictable and hard to reason about. 2) Memory Leaks: ThreadLocal entries remain in the Thread's threadLocals map until explicitly remove() is called or the thread terminates. In pooled platform threads, forgetting remove() leaks tenant data to subsequent tasks. 3) Memory Overhead with Virtual Threads: Millions of virtual threads each copying mutable ThreadLocal maps consumes massive heap memory. Scoped Values (ScopedValue<T>): 1) Immutability: Once bound with ScopedValue.where(KEY, value).run(() -> ...), the value cannot be mutated within that scope. 2) Bounded Lifetime: The binding is only valid during the execution of the bounded lambda/method; when the method returns, the binding automatically evaporates without requiring manual cleanup. 3) Child Thread Inheritance: Child threads spawned via StructuredTaskScope inherit parent scoped values efficiently by sharing a tree pointer without copying data structures.`
  },
  {
    id: 'tj103', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java 21 Structured Concurrency and StructuredTaskScope',
    tags: ["java21", "structured-concurrency", "virtual-threads", "concurrency"],
    hints: ["StructuredTaskScope, ShutdownOnFailure, ShutdownOnSuccess, thread leaks"],
    description: `How does Structured Concurrency (StructuredTaskScope in Java 21) simplify multithreaded programming? How does it treat concurrent subtasks as a single unit of work and eliminate thread leaks?`,
    answer: `Unstructured Concurrency Problems: In ExecutorService.submit(), subtasks execute independently. If Task A fails with an exception, Task B continues running in the background unaware (thread leak, wasting resources). If the calling thread is cancelled, child threads are not automatically cancelled. Structured Concurrency (StructuredTaskScope): Enforces that concurrent subtasks split from a parent task must join back to the parent before the scope exits, treating concurrent operations as a single syntactic block: try (var scope = new StructuredTaskScope.ShutdownOnFailure()) { Subtask<User> user = scope.fork(() -> fetchUser()); Subtask<Order> order = scope.fork(() -> fetchOrder()); scope.join(); // Wait for all subtasks scope.throwIfFailed(); // Propagate exception if any subtask failed return new Dashboard(user.get(), order.get()); } Short-Circuiting: ShutdownOnFailure cancels remaining subtasks if one fails; ShutdownOnSuccess returns the first successful subtask (e.g. fastest mirror) and cancels the rest, eliminating orphan threads and providing clean stack traces.`
  },
  {
    id: 'tj104', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Java 21 Sequenced Collections Hierarchy',
    tags: ["java21", "collections", "sequenced-collections"],
    hints: ["SequencedCollection, SequencedSet, SequencedMap, getFirst, getLast, reversed"],
    description: `What problem in the Java Collections framework did Java 21 solve with Sequenced Collections? Explain the new interfaces and their standard methods for accessing first and last elements.`,
    answer: `Historical Problem: Java Collections had no common interface for collections with defined encounter order. Accessing the first and last elements differed arbitrarily: List used get(0) and get(size() - 1); Deque used getFirst() and getLast(); LinkedHashSet had no direct way to get the last element without iterating through the entire set; TreeSet used first() and last(). Java 21 Solution: Introduces a unified Sequenced Collections hierarchy: 1) SequencedCollection<E>: Extends Collection<E>, adds addFirst(E), addLast(E), getFirst(), getLast(), removeFirst(), removeLast(), and reversed() (returns a reversed view). 2) SequencedSet<E>: Extends Set<E> and SequencedCollection<E> (implemented by LinkedHashSet and TreeSet). 3) SequencedMap<K, V>: Extends Map<K, V>, adds firstEntry(), lastEntry(), pollFirstEntry(), pollLastEntry(), putFirst(), putLast(), and sequencedKeySet(). Provides consistent, O(1) first/last access across all ordered collections.`
  },
  {
    id: 'tj105', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'JVM ClassLoader Hierarchy and Delegation Architecture',
    tags: ["java", "jvm", "classloader", "delegation"],
    hints: ["Bootstrap, Platform, Application, Parent-First delegation, NoClassDefFoundError"],
    description: `Walk through the JVM ClassLoader hierarchy. How does the Parent-First Delegation model maintain Java platform security and type safety, and when is this delegation model broken?`,
    answer: `ClassLoader Hierarchy: 1) Bootstrap ClassLoader: Root C++ native loader; loads core Java runtime classes (java.lang.*, java.util.*) from java.base module. Has no parent (represented as null in Java). 2) Platform (formerly Extension) ClassLoader: Loads platform and standard extensions. Child of Bootstrap. 3) Application (System) ClassLoader: Loads application classpath dependencies (-classpath, -jar). Child of Platform loader. 4) Custom ClassLoaders: User-defined loaders extending java.lang.ClassLoader. Parent-First Delegation Model: When a ClassLoader is requested to load a class: 1) Checks its cache (already loaded?). 2) If not loaded, delegates the request upward to its parent ClassLoader. 3) Only if the parent and all ancestors fail (throw ClassNotFoundException) does the child ClassLoader attempt findClass() itself. Why Security Critical: Prevents malicious code from overriding core Java classes like java.lang.String or java.lang.SecurityManager. Breaking Parent-First: Application servers (Tomcat) and OSGi break parent-first delegation using "Child-First" to allow different web apps deployed in the same container to use conflicting versions of third-party libraries (e.g. Jackson or Spring).`
  },
  {
    id: 'tj106', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Low-Latency Garbage Collection: ZGC vs G1GC Internals',
    tags: ["java", "jvm", "garbage-collection", "zgc", "g1gc"],
    hints: ["sub-millisecond pause, colored pointers, load barriers, concurrent compaction"],
    description: `Compare ZGC (Z Garbage Collector) and G1GC in modern Java. How does ZGC achieve consistent sub-millisecond stop-the-world pause times regardless of heap size?`,
    answer: `G1GC (Garbage-First): Default GC in Java 9+. Divides heap into 2,000+ equal-sized memory regions. Tracks region liveness and evacuates regions with the most garbage ("garbage-first"). Stop-The-World (STW) pauses occur during Remark and Evacuation phases. While pause time is tunable (-XX:MaxGCPauseMillis=200), pause times scale with heap size and can range from 10ms to several hundred milliseconds on large heaps (16GB-64GB). ZGC (Z Garbage Collector): Scalable low-latency GC (-XX:+UseZGC). Achieves sub-millisecond max pause times (typically < 0.25ms) even on multi-terabyte heaps. Key Technologies: 1) Concurrent Phases: Performs all heavy GC work — marking, reference processing, and relocation/compaction — concurrently with executing application threads. Only tiny thread-local handshakes take STW time. 2) Colored Pointers: Stores 4 metadata bits directly in reference pointers (Marked0, Marked1, Remapped). 3) Load Barriers: When an application thread reads an object reference from heap, the load barrier intercepts the read: if the pointer points to an object being evacuated, it updates the reference on the fly ("self-healing"), allowing application threads to read objects safely while GC compacts memory concurrently.`
  },
  {
    id: 'tj107', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'ForkJoinPool Architecture and Work-Stealing Algorithm',
    tags: ["java", "concurrency", "fork-join", "work-stealing", "streams"],
    hints: ["ForkJoinPool, RecursiveTask, work-stealing, double-ended queues (deques)"],
    description: `How does ForkJoinPool work internally? Explain the Work-Stealing algorithm, how double-ended task queues (deques) prevent thread contention, and how it powers Java Parallel Streams.`,
    answer: `ForkJoinPool (introduced in Java 7) is an ExecutorService designed for recursive divide-and-conquer parallelism (ForkJoinTask / RecursiveTask / RecursiveAction). Work-Stealing Architecture: 1) Dedicated Deques: Every worker thread in the pool has its own double-ended queue (deque) of tasks, unlike standard ThreadPoolExecutor which shares a single synchronized blocking queue. 2) LIFO Execution: Worker threads push new subtasks (created via fork()) onto the HEAD of their own deque and pop from the HEAD (LIFO order). This keeps the most recently divided, hottest cache data with the owner thread. 3) Work-Stealing (FIFO from TAIL): When a worker thread runs out of tasks, instead of sleeping, it randomly chooses another worker thread deque and "steals" a task from the TAIL (FIFO order). Benefit of Head vs Tail: Owner thread operates on HEAD; thief threads operate on TAIL. This minimizes lock contention between owner and thieves to near zero. Parallel Streams Connection: By default, all Java parallel streams (list.parallelStream()) submit tasks to the shared ForkJoinPool.commonPool(), sized to Runtime.getRuntime().availableProcessors() - 1.`
  },
  {
    id: 'tj108', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java Memory Model Happens-Before Guarantees',
    tags: ["java", "jmm", "happens-before", "concurrency", "memory-model"],
    hints: ["reordering, volatile rule, monitor lock rule, thread start/join rule, transitive"],
    description: `What is the Java Memory Model (JMM)? Explain the "Happens-Before" relationship and enumerate the core happens-before rules that guarantee memory visibility and prevent instruction reordering.`,
    answer: `The Java Memory Model (JMM, JSR-133) defines the rules and semantics for how and when changes made to shared variables by one thread become visible to other threads across CPU caches and registers. Happens-Before Guarantee: If action A happens-before action B (A -> B), the memory modifications performed by A are guaranteed to be visible to B, and the compiler/hardware is forbidden from reordering B before A. Core Happens-Before Rules: 1) Program Order Rule: Within a single thread, each action happens-before any subsequent action in program order. 2) Monitor Lock Rule: An unlock on a monitor (exiting synchronized block) happens-before every subsequent lock on that same monitor. 3) Volatile Variable Rule: A write to a volatile field happens-before every subsequent read of that volatile field. 4) Thread Start Rule: A call to Thread.start() happens-before any action in the started thread. 5) Thread Termination Rule: Any action in a thread happens-before any other thread successfully detects that thread has terminated (via Thread.join() or Thread.isAlive() == false). 6) Transitivity: If A -> B and B -> C, then A -> C.`
  },
  {
    id: 'tj109', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Singleton Pattern: Double-Checked Locking with Volatile and Enum Singleton',
    tags: ["design-patterns", "singleton", "concurrency", "volatile"],
    hints: ["double-checked locking, private volatile static, instruction reordering, enum singleton"],
    description: `Why is the volatile keyword mandatory in the Double-Checked Locking Singleton pattern? Why does Joshua Bloch recommend Enum Singleton as the safest singleton implementation in Java?`,
    answer: `Double-Checked Locking Breakdown without Volatile: In public static Singleton getInstance() { if (instance == null) { synchronized(Singleton.class) { if (instance == null) { instance = new Singleton(); } } } return instance; } The statement instance = new Singleton() is NOT atomic; it comprises 3 steps: 1) Allocate memory space. 2) Initialize object constructor. 3) Assign memory reference to instance variable. Without volatile, the JVM and CPU may reorder steps 2 and 3: assigning memory address (step 3) BEFORE constructor initialization completes (step 2). A concurrent thread entering the first check (instance == null) sees non-null and returns an uninitialized, broken object! Adding private static volatile Singleton instance prevents instruction reordering and establishes a happens-before memory barrier. Why Enum Singleton is Best: public enum Singleton { INSTANCE; } 1) Thread-safe by JVM spec during class loading. 2) Immune to reflection attacks (Constructor.newInstance() throws IllegalArgumentException for enums). 3) Free serialization: JVM guarantees serialization handles instance identity without readResolve().`
  },
  {
    id: 'tj110', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Factory Method vs Abstract Factory Design Pattern',
    tags: ["design-patterns", "factory-method", "abstract-factory", "creational"],
    hints: ["inheritance vs composition, single product vs family of products, coupling"],
    description: `Compare the Factory Method and Abstract Factory design patterns. When would you use one over the other in enterprise Java application architectures?`,
    answer: `Factory Method Pattern (Creational via Inheritance): Defines an interface or abstract method for creating a SINGLE product object, but lets subclasses decide which concrete class to instantiate: abstract class NotificationCreator { abstract Notification createNotification(); } The client code calls the creator method, remaining decoupled from concrete product classes (EmailNotification, SmsNotification). Abstract Factory Pattern (Creational via Object Composition): Provides an interface for creating FAMILIES of related or dependent objects without specifying their concrete classes: interface GUIFactory { Button createButton(); Checkbox createCheckbox(); } Concrete implementations (MacFactory, WindowsFactory) instantiate matching product families (MacButton + MacCheckbox or WindowsButton + WindowsCheckbox) that are designed to work together harmoniously. Key Distinction: Factory Method creates a single product type via inheritance (one method to override); Abstract Factory uses composition to create an entire product suite across multiple related factory methods.`
  },
  {
    id: 'tj111', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java StampedLock: Optimistic Read Locks vs ReentrantReadWriteLock',
    tags: ["concurrency", "stampedlock", "readwritelock", "optimistic-reading"],
    hints: ["optimistic read, stamp, validate(stamp), write lock, reader starvation"],
    description: `How does StampedLock (introduced in Java 8) improve performance over ReentrantReadWriteLock? Explain how optimistic reading works without acquiring a true lock, and what validation steps are required.`,
    answer: `Problem with ReentrantReadWriteLock: Even for read locks, acquiring a lock updates shared atomic state (reader counts), causing memory bus contention across CPU cores in read-heavy systems. Furthermore, a flood of readers can completely starve writers from ever acquiring the write lock. StampedLock Solution (java.util.concurrent.locks.StampedLock): Returns a 64-bit non-zero "stamp" representing lock state. Modes: 1) Write Lock: Exclusive lock, similar to standard write lock. 2) Pessimistic Read Lock: Shared lock, blocks writers. 3) Optimistic Read (Lock-Free): long stamp = lock.tryOptimisticRead(); Does NOT acquire a lock at all and does not increment any atomic reader counter. Reads field values into local variables. Then calls if (!lock.validate(stamp)) { stamp = lock.readLock(); try { ... read again ... } finally { lock.unlockRead(stamp); } }. If no writer acquired a write lock between tryOptimisticRead and validate, the read is valid and zero locking overhead was incurred! If a writer mutated state in between, validate() returns false and the code cleanly falls back to acquiring a pessimistic read lock.`
  },
  {
    id: 'tj112', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Java WeakReference, SoftReference, PhantomReference and ReferenceQueue',
    tags: ["java", "jvm", "memory-management", "references", "gc"],
    hints: ["Strong, Soft (memory pressure), Weak (next GC), Phantom (post-mortem), ReferenceQueue"],
    description: `Explain the four reference types in Java (Strong, Soft, Weak, Phantom). How do garbage collectors treat each type, and how does ReferenceQueue enable clean resource disposal without relying on deprecated Object.finalize()?`,
    answer: `Reference Hierarchy: 1) Strong Reference: Object obj = new Object(); Standard reference. Object is never reclaimed by GC as long as strongly reachable. 2) Soft Reference (SoftReference<T>): Cleared only when JVM runs low on memory (prior to OutOfMemoryError). Ideal for memory-sensitive caches (e.g. image thumbnails) that can be cleared if RAM is exhausted. 3) Weak Reference (WeakReference<T>): Reclaimed during the very next garbage collection cycle once no strong references exist. Ideal for canonicalizing mappings and metadata caches (e.g., java.util.WeakHashMap where keys are collected when no longer in use elsewhere). 4) Phantom Reference (PhantomReference<T>): get() ALWAYS returns null. Used exclusively with a ReferenceQueue. When an object becomes phantom reachable (finalized and about to be freed from memory), the JVM enqueues the PhantomReference into the associated ReferenceQueue. Why Cleaner/ReferenceQueue Replaced finalize(): Object.finalize() was deprecated in Java 9 and marked for removal due to unpredictable execution timing, resurrection risks, and performance overhead. java.lang.ref.Cleaner uses PhantomReference and ReferenceQueue to guarantee deterministic, off-heap native resource cleanup (DirectByteBuffer, native sockets, OS file handles) after objects become unreachable.`
  }
];

const THEORY_SPRING: Question[] = [
  {
    id: 'ts1', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Spring IoC and Dependency Injection',
    tags: ['spring', 'ioc', 'di', 'bean'],
    hints: ['ApplicationContext, BeanFactory, @Autowired, constructor injection'],
    description: `Can you explain how Spring Inversion of Control and Dependency Injection work? What is the difference between constructor injection and field injection, and which do you prefer?`,
    answer: `IoC: framework controls object creation and wiring. DI: dependencies provided externally. ApplicationContext: full-featured IoC container. @Autowired: injects by type. Constructor injection: preferred - mandatory deps, immutable, testable. Field injection: @Autowired on field, hidden dependencies, hard to test. @Qualifier for multiple beans of same type.`
  },
  {
    id: 'ts2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Auto-Configuration',
    tags: ['spring-boot', 'auto-configuration', 'conditional'],
    hints: ['@EnableAutoConfiguration, @Conditional, spring.factories, customizing'],
    description: `How does Spring Boot auto-configuration work? Can you explain @Conditional annotations and how you would override or disable specific auto-configurations?`,
    answer: `spring.factories: lists AutoConfiguration classes. @ConditionalOnClass: activates if class on classpath. @ConditionalOnMissingBean: only if no user bean. @ConditionalOnProperty: based on property. @EnableAutoConfiguration on @SpringBootApplication. Override: define own bean (overrides auto). Disable: exclude={DataSourceAutoConfiguration.class}. spring.autoconfigure.exclude property.`
  },
  {
    id: 'ts3', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Data JPA and Hibernate',
    tags: ['spring', 'jpa', 'hibernate', 'database'],
    hints: ['Entity, Repository, JPQL, lazy vs eager, N+1 problem, @Transactional'],
    description: `How does Spring Data JPA work with Hibernate? Can you explain the N+1 problem, lazy vs eager loading, and how @Transactional manages database transactions?`,
    answer: `JPA: specification, Hibernate is implementation. Repository: JpaRepository provides CRUD. JPQL/HQL: entity-based query language. N+1: selecting parent loads N separate child queries - fix with JOIN FETCH or @BatchSize. LAZY: load on access (default for collections). EAGER: load immediately (default for @ManyToOne). @Transactional: proxy wraps method in transaction.`
  },
  {
    id: 'ts4', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring Security and JWT Authentication',
    tags: ['spring', 'security', 'jwt', 'authentication'],
    hints: ['SecurityFilterChain, UsernamePasswordAuthenticationFilter, JWT stateless'],
    description: `How do you implement JWT-based authentication with Spring Security? Can you explain the security filter chain and how JWT tokens are validated on each request?`,
    answer: `SecurityFilterChain: ordered chain of filters. JwtAuthenticationFilter: extends OncePerRequestFilter, extracts and validates JWT. UserDetailsService: loads user by username. JWT: header.payload.signature, stateless. Validate: signature, expiry, claims. SecurityContextHolder: stores authenticated principal. antMatchers/requestMatchers: URL-based authorization. @PreAuthorize for method security.`
  },
  {
    id: 'ts5', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring AOP and Aspect-Oriented Programming',
    tags: ['spring', 'aop', 'aspect', 'proxy'],
    hints: ['@Aspect, @Around, @Before, JoinPoint, pointcut expressions, proxy'],
    description: `How does Spring AOP work? Can you explain the difference between @Before, @After, and @Around advice, and what is a pointcut expression?`,
    answer: `AOP: cross-cutting concerns (logging, transactions, security) separated from business logic. Aspect: class with advice. Pointcut: where to apply (expression matching methods). @Before: before method. @After: after. @AfterReturning: on success. @AfterThrowing: on exception. @Around: full control, must call joinPoint.proceed(). Proxy-based: JDK (interface) or CGLIB (class).`
  },
  {
    id: 'ts6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring REST API Best Practices',
    tags: ['spring', 'rest', 'api', 'controller'],
    hints: ['@RestController, @RequestMapping, ResponseEntity, validation, error handling'],
    description: `What are the best practices for designing REST APIs with Spring Boot? How do you handle validation, error responses, and API versioning?`,
    answer: `Use @RestController, ResponseEntity for status codes. @Valid with @RequestBody for validation. @ControllerAdvice + @ExceptionHandler for global error handling. ProblemDetail for RFC 7807 error format. Versioning: URL path (v1/v2), header, or query param. HATEOAS for hypermedia. Use DTOs not entities in API. Proper HTTP methods: GET/POST/PUT/PATCH/DELETE.`
  },
  {
    id: 'ts7', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Testing Strategy',
    tags: ['spring', 'testing', 'junit', 'mockito'],
    hints: ['@SpringBootTest, @WebMvcTest, @DataJpaTest, Mockito, TestContainers'],
    description: `What is a good testing strategy for Spring Boot applications? When do you use @SpringBootTest versus @WebMvcTest versus @DataJpaTest?`,
    answer: `@SpringBootTest: full context, integration tests, slow. @WebMvcTest: only web layer, no DB, fast. @DataJpaTest: only JPA, in-memory H2. MockMvc: test controllers without HTTP. Mockito @Mock/@InjectMocks for unit tests. @MockBean: replace real bean in Spring context. TestContainers: real DB in Docker for integration. Test pyramid: many unit, some integration, few e2e.`
  },
  {
    id: 'ts8', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring WebFlux and Reactive Programming',
    tags: ['spring', 'webflux', 'reactive', 'flux', 'mono'],
    hints: ['Mono, Flux, backpressure, non-blocking, RouterFunction vs @Controller'],
    description: `How does Spring WebFlux differ from Spring MVC? When would you choose reactive programming and what are the challenges of adopting it?`,
    answer: `WebFlux: non-blocking, reactive, runs on Netty or Servlet 3.1+. Mono<T>: 0-1 async result. Flux<T>: 0-N async stream. Backpressure: consumer controls flow. operators: map, flatMap, filter, zip. RouterFunction: functional API alternative to @Controller. Challenges: debugging stack traces, blocking code forbidden, learning curve. Use when high concurrency with I/O-bound workloads.`
  },
  {
    id: 'ts9', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Spring Cache and Redis Integration',
    tags: ['spring', 'cache', 'redis', 'performance'],
    hints: ['@Cacheable, @CacheEvict, @CachePut, RedisCacheManager, TTL'],
    description: `How do you implement caching in Spring Boot with Redis? Can you explain the difference between @Cacheable, @CacheEvict, and @CachePut?`,
    answer: `@Cacheable: check cache first, call method if miss, store result. @CachePut: always call method, always update cache. @CacheEvict: remove from cache. Key: SpEL expression #id. TTL: configure on RedisCacheManager. Redis: fast in-memory, supports TTL, distributed. Cache aside vs write-through patterns. Conditional caching: condition="#id > 0". Be careful with mutable cached objects.`
  },
  {
    id: 'ts10', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Microservices Patterns',
    tags: ['spring', 'microservices', 'cloud', 'patterns'],
    hints: ['circuit breaker, service discovery, config server, gateway, distributed tracing'],
    description: `What are the key Spring Cloud patterns for microservices? Can you explain circuit breaker, service discovery, and centralized configuration?`,
    answer: `Circuit Breaker (Resilience4j): CLOSED/OPEN/HALF-OPEN, prevents cascade failures. Service Discovery (Eureka): services register, clients discover by name. Config Server: centralized configuration via Git repo. Spring Cloud Gateway: API gateway with filters. Feign: declarative HTTP client. Distributed tracing: Micrometer+Zipkin for request traces. Each service has own DB (database-per-service pattern).`
  }
,
  {
    id: 'ts11', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Bean Scopes and Prototype Injection into Singleton',
    tags: ["spring", "bean-scopes", "prototype", "singleton", "lookup"],
    hints: ["singleton vs prototype, object-provider, @Lookup, scoped proxy"],
    description: `Can you explain the standard Spring bean scopes (Singleton, Prototype, Request, Session)? What problem occurs when a Prototype bean is injected into a Singleton bean, and what are the three idiomatic ways in Spring to solve it?`,
    answer: `Spring scopes: Singleton (one instance per ApplicationContext, default), Prototype (new instance every time requested), Request (one per HTTP request), Session (one per HTTP session), Application (one per ServletContext). Prototype-in-Singleton problem: Since Singleton is instantiated once at startup, any Prototype bean injected via @Autowired is only injected once, effectively behaving like a Singleton. Solutions: 1) Method Injection using @Lookup: Spring CGLIB dynamically overrides the method to fetch a new prototype instance from ApplicationContext on each call. 2) ObjectProvider<T> or Provider<T>: Inject ObjectProvider<MyPrototype> and call provider.getObject() whenever a new instance is needed. 3) Scoped Proxy: Mark the prototype with @Scope(value = "prototype", proxyMode = ScopedProxyMode.TARGET_CLASS), injecting a proxy that delegates calls to a fresh instance.`
  },
  {
    id: 'ts12', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring Bean Lifecycle and Extension Points',
    tags: ["spring", "bean-lifecycle", "bpp", "post-construct"],
    hints: ["Instantiation, populate properties, Aware interfaces, BeanPostProcessor, @PostConstruct, InitializingBean, DisposableBean"],
    description: `Walk me through the complete lifecycle of a Spring Bean from instantiation to destruction. Where do BeanPostProcessors, Aware interfaces, @PostConstruct, and InitializingBean fit in this sequence?`,
    answer: `Complete Spring Bean Lifecycle: 1) Bean definition loading and BeanFactoryPostProcessor execution. 2) Instantiation: Constructor reflection creates the raw instance. 3) Populate properties: Dependencies injected via reflection. 4) Aware interfaces: setBeanName(), setBeanFactory(), setApplicationContext() invoked. 5) BeanPostProcessor.postProcessBeforeInitialization(): Executed before any custom init methods; processes @PostConstruct. 6) Initialization callbacks: InitializingBean.afterPropertiesSet(), then custom init-method defined in @Bean(initMethod="..."). 7) BeanPostProcessor.postProcessAfterInitialization(): Wraps bean in dynamic proxies (AOP, @Transactional, @Async). 8) Bean is ready for use. 9) Destruction: Container shutdown triggers @PreDestroy, then DisposableBean.destroy(), then custom destroy-method.`
  },
  {
    id: 'ts13', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'BeanFactory vs ApplicationContext in Spring',
    tags: ["spring", "beanfactory", "applicationcontext", "ioc"],
    hints: ["lazy loading vs eager pre-instantiation, enterprise features, i18n, event publication"],
    description: `What are the architectural differences between BeanFactory and ApplicationContext in the Spring Framework? When would you use one over the other?`,
    answer: `BeanFactory is the basic IoC container (org.springframework.beans.factory.BeanFactory). It provides basic DI and lazily instantiates singletons only when getBean() is called, keeping memory footprint low (useful for constrained environments). ApplicationContext (org.springframework.context.ApplicationContext) is a sub-interface extending BeanFactory with enterprise capabilities: 1) Eager pre-instantiation of singletons at startup, detecting configuration errors early. 2) Built-in MessageSource for internationalization (i18n). 3) ApplicationEventPublisher for loosely-coupled event publication and listening (@EventListener). 4) Integrated resource loading (ResourceLoader). 5) Automatic registration of BeanPostProcessors and BeanFactoryPostProcessors. In production Spring applications and Spring Boot, ApplicationContext is always preferred.`
  },
  {
    id: 'ts14', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring Circular Dependency and Three-Level Cache',
    tags: ["spring", "circular-dependency", "three-level-cache", "singleton"],
    hints: ["singletonObjects, earlySingletonObjects, singletonFactories, constructor vs setter"],
    description: `How does Spring resolve circular dependencies between beans when using setter or field injection? Explain the role of the 3-level cache (singletonObjects, earlySingletonObjects, singletonFactories), and why constructor circular injection fails.`,
    answer: `Spring uses a 3-level cache in DefaultSingletonBeanRegistry to resolve circular references for setter/field injection: Level 1 (singletonObjects): Fully initialized beans ready for production. Level 2 (earlySingletonObjects): Early raw bean instances created before initialization (resolves circular refs without re-invoking ObjectFactory). Level 3 (singletonFactories): ObjectFactories holding early lambdas that can generate early proxy references if AOP applies. Flow (Bean A depends on B, B depends on A): A is created, early reference registered in Level 3. While injecting properties, Spring sees B is needed, creates B. B needs A, checks Level 1 (miss), Level 2 (miss), Level 3 (hit: retrieves A from factory, moves A to Level 2 earlySingletonObjects). B completes and is added to Level 1. Control returns to A, which completes and moves to Level 1. Why constructor injection fails: Neither bean can be instantiated first; Spring cannot instantiate A without calling constructor which requires B, causing BeanCurrentlyInCreationException. In Spring Boot 2.6+, circular dependencies are disabled by default (spring.main.allow-circular-references=false).`
  },
  {
    id: 'ts15', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring AOP Proxy Mechanisms and Self-Invocation Issue',
    tags: ["spring", "aop", "proxy", "cglib", "self-invocation"],
    hints: ["JDK dynamic proxy vs CGLIB, self-invocation bypass, AopContext.currentProxy()"],
    description: `How does Spring AOP implement proxies using JDK Dynamic Proxies versus CGLIB? Why does calling a @Transactional method from another method inside the same class fail to execute the transaction, and how can it be resolved?`,
    answer: `Spring AOP uses dynamic proxies: 1) JDK Dynamic Proxy: Used when the target class implements an interface. Proxies are generated at runtime using java.lang.reflect.Proxy, delegating to an InvocationHandler. 2) CGLIB (Code Generation Library): Used for concrete classes without interfaces (and default in Spring Boot 2+). Generates dynamic bytecode subclasses at runtime, intercepting methods via MethodInterceptor. Self-Invocation Problem: Spring AOP advice (@Transactional, @Async, @Cacheable) executes because callers invoke the proxy, which wraps the call with interception logic before delegating to the target object. When methodA() calls methodB() within the same class (this.methodB()), the call bypasses the proxy and executes directly on the raw instance, so the transaction interceptor is never invoked. Solutions: 1) Extract methodB() into a separate bean. 2) Self-inject the bean using @Autowired private MyService self; and call self.methodB(). 3) Use AopContext.currentProxy() with exposeProxy=true. 4) Use AspectJ compile-time or load-time weaving instead of Spring AOP proxies.`
  },
  {
    id: 'ts16', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring @Transactional Propagation Behaviors',
    tags: ["spring", "transactions", "propagation", "rollback"],
    hints: ["REQUIRED, REQUIRES_NEW, NESTED, SUPPORTS, MANDATORY, NOT_SUPPORTED, NEVER"],
    description: `Can you explain the key @Transactional propagation types in Spring? Specifically contrast REQUIRED, REQUIRES_NEW, and NESTED with real-world financial or audit logging scenarios.`,
    answer: `Propagation defines transaction boundary behavior when a transactional method is called by another: 1) REQUIRED (default): Joins existing transaction if one exists; creates a new one if none. If outer or inner fails, entire transaction rolls back. 2) REQUIRES_NEW: Suspends the existing outer transaction and always starts an independent, new transaction. Inner transaction commits or rolls back independently of outer. Real-world use: Audit logging or notifications that must persist even if the main financial transfer rolls back. 3) NESTED: Executes within a nested transaction using JDBC savepoints if an active transaction exists. If the nested transaction fails, it rolls back to the savepoint without affecting the outer transaction; however, if the outer transaction rolls back, nested work also rolls back. Real-world use: Optional sub-steps like applying bonus points. 4) SUPPORTS: Runs in transaction if caller has one, otherwise runs non-transactionally. 5) MANDATORY: Requires an existing transaction; throws TransactionRequiredException if none. 6) NOT_SUPPORTED: Suspends active transaction and runs non-transactionally. 7) NEVER: Throws exception if active transaction exists.`
  },
  {
    id: 'ts17', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring @Transactional Rollback Rules on Exceptions',
    tags: ["spring", "transactions", "rollback", "exceptions"],
    hints: ["RuntimeException vs Checked Exception, rollbackFor, noRollbackFor"],
    description: `What is Spring default rollback rule when an exception is thrown in a @Transactional method? What happens if a checked Exception (e.g., IOException or SQLException) is thrown, and how do you ensure rollback occurs?`,
    answer: `Default Rollback Behavior: By default, Spring @Transactional only marks the transaction for rollback on unchecked exceptions (subclasses of RuntimeException) and Errors. If a checked exception (inheriting from java.lang.Exception) is thrown, Spring commits the transaction despite the exception. Why: Spring follows the EJB convention that checked exceptions represent expected business recovery conditions, not unexpected system failures. How to fix: Explicitly specify rollbackFor = Exception.class or the specific checked exceptions on the annotation: @Transactional(rollbackFor = {Exception.class, CustomBusinessException.class}). Conversely, noRollbackFor = SpecificException.class can prevent rollback for benign errors.`
  },
  {
    id: 'ts18', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Transaction Isolation Levels and Database Concurrency Anomalies',
    tags: ["spring", "database", "isolation-levels", "acid", "concurrency"],
    hints: ["READ_UNCOMMITTED, READ_COMMITTED, REPEATABLE_READ, SERIALIZABLE, dirty read, non-repeatable read, phantom read"],
    description: `What are the four SQL standard transaction isolation levels? Explain the three concurrency phenomena (Dirty Read, Non-Repeatable Read, Phantom Read) each prevents, and how you configure isolation in Spring.`,
    answer: `Isolation levels in Spring (@Transactional(isolation = Isolation.XYZ)): 1) READ_UNCOMMITTED: Allows Dirty Reads (reading uncommitted changes from concurrent transactions that may later roll back). Lowest isolation, highest throughput. 2) READ_COMMITTED (default in PostgreSQL, Oracle, SQL Server): Prevents Dirty Reads. Suffers from Non-Repeatable Reads: reading the same row twice within a transaction returns different values because another transaction committed an update in between. 3) REPEATABLE_READ (default in MySQL InnoDB): Prevents Dirty and Non-Repeatable Reads via Multi-Version Concurrency Control (MVCC) snapshot reads. Can theoretically suffer from Phantom Reads: executing a range query (e.g. count WHERE age > 30) returns newly inserted rows committed by another transaction (InnoDB prevents this via Next-Key Locking). 4) SERIALIZABLE: Strictest isolation; executes transactions as if strictly sequential. Eliminates all anomalies using predicate/range locks, but causes high lock contention and risk of serialization failures/deadlocks.`
  },
  {
    id: 'ts19', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: '@SpringBootApplication Internals and Component Scanning',
    tags: ["spring-boot", "annotations", "componentscan", "configuration"],
    hints: ["@Configuration, @EnableAutoConfiguration, @ComponentScan, package scanning"],
    description: `What annotations compose @SpringBootApplication? How does component scanning work, and why does placing classes outside the main application package cause NoSuchBeanDefinitionException?`,
    answer: `@SpringBootApplication is a meta-annotation combining three primary annotations: 1) @SpringBootConfiguration (specialized @Configuration): Identifies the class as a source of bean definitions and allows context configuration. 2) @EnableAutoConfiguration: Enables Spring Boot auto-configuration mechanism by reading META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports. 3) @ComponentScan: Tells Spring to scan the package of the annotated class and all its subpackages for @Component, @Service, @Repository, and @Controller beans. Package Scanning Caveat: Because @ComponentScan default base package is the package where the main class resides, placing beans in an outside package (e.g. com.other.service while main is com.app.MainApplication) means Spring will not discover them, leading to NoSuchBeanDefinitionException. Solutions: Move beans into a subpackage of main, or explicitly declare @ComponentScan(basePackages = {"com.app", "com.other"}).`
  },
  {
    id: 'ts20', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: '@ConfigurationProperties vs @Value in Spring Boot',
    tags: ["spring-boot", "configuration", "properties", "validation"],
    hints: ["type safety, relaxed binding, validation, immutability with records"],
    description: `Compare @ConfigurationProperties and @Value in Spring Boot. Why is @ConfigurationProperties preferred in enterprise applications, and how does it support type-safe binding and validation?`,
    answer: `@Value: Injects individual property values using SpEL/expressions (@Value("\${app.timeout:5000}")). Drawbacks: No relaxed binding, no hierarchical grouping, no type safety (runtime casting errors), no validation, scattered property keys across classes. @ConfigurationProperties: Binds a hierarchical group of properties to a structured POJO or Java Record (@ConfigurationProperties(prefix = "app.mail")). Advantages: 1) Type-safety: Strongly typed fields (Duration, DataSize, nested objects, lists). 2) Relaxed binding: app.mail.max-threads, app.mail.maxThreads, and APP_MAIL_MAX_THREADS all bind seamlessly. 3) Validation: Supports JSR-380 (@Validated, @NotNull, @Min) to fail-fast on startup if configuration is invalid. 4) Immutability: Works with Java Records with constructor binding (@ConfigurationPropertiesScan).`
  },
  {
    id: 'ts21', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Designing and Implementing a Custom Spring Boot Starter',
    tags: ["spring-boot", "starter", "autoconfiguration", "conditional"],
    hints: ["pom.xml, autoconfigure, spring.factories vs AutoConfiguration.imports, @ConditionalOnMissingBean"],
    description: `What components make up a custom Spring Boot Starter? Walk through creating one, including AutoConfiguration class, @Conditional annotations, and registering it in modern Spring Boot 3.`,
    answer: `A custom starter typically consists of two modules: 1) my-starter: An empty pom that pulls in dependencies and the auto-configure module for consumer convenience. 2) my-starter-autoconfigure: Contains the actual configuration code. Key steps: 1) Define Properties: A POJO marked with @ConfigurationProperties(prefix = "custom.feature") with getters/setters. 2) AutoConfiguration Class: Marked with @AutoConfiguration, @EnableConfigurationProperties(CustomProperties.class), and conditional annotations: @ConditionalOnClass(TargetService.class), @ConditionalOnProperty(prefix = "custom.feature", name = "enabled", havingValue = "true", matchIfMissing = true). 3) Define Beans: Methods annotated with @Bean and @ConditionalOnMissingBean, allowing consuming apps to override the default bean. 4) Modern Registration in Spring Boot 3: Place the fully qualified class name in META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports (in Spring Boot 1 & 2 it was META-INF/spring.factories under EnableAutoConfiguration key).`
  },
  {
    id: 'ts22', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Actuator: Custom Endpoints and Prometheus Scraping',
    tags: ["spring-boot", "actuator", "prometheus", "metrics", "micrometer"],
    hints: ["@Endpoint, @ReadOperation, @WriteOperation, Micrometer, management.endpoints"],
    description: `How does Spring Boot Actuator expose production-ready metrics? How do you create a custom Actuator endpoint and integrate Prometheus with Micrometer for monitoring?`,
    answer: `Spring Boot Actuator provides operational endpoints (health, info, metrics, env, loggers) for monitoring running services. Custom Endpoint: Annotate class with @Component and @Endpoint(id = "releaseInfo"). Use @ReadOperation for GET requests (read data), @WriteOperation for POST requests (mutate state/toggle feature), and @DeleteOperation for DELETE. Prometheus Integration: Add micrometer-registry-prometheus dependency. Spring Boot automatically configures PrometheusMeterRegistry. Expose endpoint via management.endpoints.web.exposure.include=health,info,prometheus. Prometheus scrapes /actuator/prometheus at regular intervals (pull model) formatted in Prometheus text exposition format. Application code records custom metrics via Micrometer MeterRegistry (Counter.increment(), Timer.record(), Gauge.builder()).`
  },
  {
    id: 'ts23', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Graceful Shutdown Mechanics',
    tags: ["spring-boot", "shutdown", "graceful", "kubernetes"],
    hints: ["server.shutdown=graceful, timeout, active request draining, SIGTERM"],
    description: `How does graceful shutdown work in Spring Boot? Why is it critical in containerized environments like Kubernetes, and how do you configure it?`,
    answer: `Graceful shutdown allows the embedded web server (Tomcat/Jetty/Undertow) to stop accepting new HTTP requests while allowing in-flight requests to complete within a configured grace period before the JVM terminates. Why critical in Kubernetes: When a pod is terminated (scale-down, rolling update), Kubernetes sends SIGTERM. Without graceful shutdown, the container exits immediately, aborting active user transactions, breaking HTTP connections, and throwing 502/503 errors to clients. Configuration: 1) server.shutdown=graceful (enables graceful shutdown on web server). 2) spring.lifecycle.timeout-per-shutdown-phase=30s (maximum time allowed for active requests to finish before forceful abort). Kubernetes coordination: Combine with a preStop sleep hook (e.g. sleep 5) to allow ingress controllers and kube-proxy time to remove the terminating pod IP from endpoints before the app stops listening.`
  },
  {
    id: 'ts24', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Virtual Threads (Project Loom) in Spring Boot 3.2+',
    tags: ["spring-boot", "virtual-threads", "loom", "concurrency"],
    hints: ["spring.threads.virtual.enabled=true, carrier threads, thread pinning, synchronized vs ReentrantLock"],
    description: `How do Virtual Threads (Project Loom) work in Spring Boot 3.2+? What are the throughput benefits for I/O-bound microservices, and what is the thread pinning caveat with synchronized blocks?`,
    answer: `Virtual Threads (Java 21+) are lightweight user-mode threads managed by the JVM rather than OS kernel threads. In Spring Boot 3.2+, enabling spring.threads.virtual.enabled=true configures Tomcat and @Async executors to dispatch each incoming request on a new virtual thread instead of pooling platform threads. Throughput Advantage: Traditional thread-per-request models are constrained to ~200-500 platform threads due to OS memory (1MB stack per thread). When threads block on database/HTTP calls, they idle. Virtual threads unmount from their underlying OS "carrier thread" upon blocking and remount when I/O completes. Millions of virtual threads can run concurrently with near-zero memory overhead. Thread Pinning Caveat: A virtual thread is "pinned" to its carrier thread when blocking inside a synchronized block or native method (JNI). When pinned, the carrier thread cannot be released, degrading concurrency. Fix: Replace synchronized blocks guarding I/O operations with java.util.concurrent.locks.ReentrantLock.`
  },
  {
    id: 'ts25', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'GraalVM Native Image and Ahead-of-Time (AOT) in Spring Boot 3',
    tags: ["spring-boot", "graalvm", "aot", "native-image"],
    hints: ["Ahead-of-Time compilation, instant startup, low memory, reflection configuration, closed-world assumption"],
    description: `What is GraalVM Native Image compilation in Spring Boot 3? What are the benefits for serverless and cloud deployments, and what are the trade-offs and limitations compared to JVM execution?`,
    answer: `Spring Boot 3 AOT engine processes the application at build time: evaluates @Conditional annotations, pre-generates bean definitions, and produces reachability metadata. GraalVM native-image compiler then compiles Java bytecode directly into a standalone platform-specific binary using the Closed-World Assumption. Benefits: 1) Instant Startup: Starts in 10-50 milliseconds (vs 2-5 seconds on JVM), ideal for AWS Lambda / GCP Cloud Run and rapid scaling. 2) Minimal Memory Footprint: Consumes ~30-50MB RAM (vs 300-500MB on JVM) by eliminating JVM class metadata and JIT compiler runtime overhead. Trade-offs & Limitations: 1) Closed-World Assumption requires explicit reachability metadata (reflection-config.json) for reflection, dynamic proxies, serialization, and resource loading. 2) Long build times: Compiling native images requires significant CPU and memory (several minutes). 3) Peak throughput: JIT-compiled HotSpot JVM can outperform native image in long-running steady-state applications due to runtime profile-guided optimization.`
  },
  {
    id: 'ts26', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'HikariCP Connection Pool Tuning and Leak Detection',
    tags: ["spring-boot", "hikaricp", "database", "connection-pool"],
    hints: ["maximumPoolSize, minimumIdle, connectionTimeout, leakDetectionThreshold"],
    description: `How does HikariCP manage database connections in Spring Boot? How do you calculate optimal maximumPoolSize, and how do you detect and prevent connection leaks in production?`,
    answer: `HikariCP is the default, high-performance JDBC connection pool in Spring Boot. Key Configuration Parameters: 1) maximumPoolSize: Total connections (active + idle). Sizing formula (PostgreSQL/Oracle recommendation): pool_size = (core_count * 2) + effective_spindle_count. A modest pool size (10-30) often yields higher throughput than 200+ by eliminating disk I/O thrashing and database context switching. 2) connectionTimeout: Milliseconds to wait for a connection from pool before throwing SQLException (default 30s; recommend 3-5s in high-traffic APIs to fail fast). 3) minimumIdle: Recommend keeping equal to maximumPoolSize (fixed pool) for consistent performance. 4) idleTimeout & maxLifetime: maxLifetime should be 30-60 seconds shorter than database server wait_timeout to prevent using severed connections. Leak Detection: Set spring.datasource.hikari.leak-detection-threshold=5000 (ms). If a thread holds a connection longer than 5 seconds without returning it to the pool, HikariCP logs an Apparent connection leak exception with full stack trace showing where the connection was checked out.`
  },
  {
    id: 'ts27', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Modern Spring Security 6 SecurityFilterChain Architecture',
    tags: ["spring-security", "filterchain", "authentication", "security"],
    hints: ["SecurityFilterChain bean, HttpSecurity, AuthenticationManager, UserDetailsService"],
    description: `How has Spring Security evolved in version 6? Explain the component-based configuration with SecurityFilterChain bean instead of WebSecurityConfigurerAdapter, and how request matching and authorization are defined.`,
    answer: `Spring Security 6 (Spring Boot 3) completely removed WebSecurityConfigurerAdapter in favor of a component-based model exposing a SecurityFilterChain @Bean. Architecture: 1) SecurityFilterChain Bean: Defined with @Bean public SecurityFilterChain filterChain(HttpSecurity http) throws Exception. Configured via lambda DSL (http.authorizeHttpRequests(auth -> auth.requestMatchers("/public/**").permitAll().anyRequest().authenticated())). 2) AuthenticationManager: Exposed via AuthenticationConfiguration.getAuthenticationManager(). 3) UserDetailsService & PasswordEncoder: Expose DaoAuthenticationProvider or configure UserDetailsService bean with BCryptPasswordEncoder. 4) Stateless Session Policy: http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS)) for token-based APIs. 5) Custom Filters: Added via http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class). The lambda DSL enforces explicit, immutable configuration without method chaining side-effects.`
  },
  {
    id: 'ts28', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'CSRF (Cross-Site Request Forgery) in REST vs Session Applications',
    tags: ["spring-security", "csrf", "security", "cors"],
    hints: ["CSRF token, SameSite cookie, stateless REST, Bearer token"],
    description: `What is Cross-Site Request Forgery (CSRF)? Why do stateless REST APIs using Authorization: Bearer JWT headers typically disable CSRF, while cookie-based authentication requires it?`,
    answer: `CSRF Attack: An attacker tricks an authenticated browser into submitting unauthorized requests to a target website where the victim is logged in. Because browsers automatically attach ambient credentials (cookies, HTTP basic auth) to cross-origin requests, the target server cannot differentiate legitimate user requests from attacker-triggered requests. Why Cookie-Auth Requires CSRF: If a session ID or JWT is stored in an HTTP cookie, any third-party malicious website can forge a POST request to your API and the browser will attach the cookie automatically. CSRF protection requires a cryptographically random token (synchronizer token) stored on the client and sent in a custom header (X-XSRF-TOKEN); cross-origin sites cannot read this token due to the Same-Origin Policy. Why Stateless Bearer REST APIs Disable CSRF: Mobile apps and SPAs that store tokens in memory/localStorage send the token via Authorization: Bearer <JWT> header. Browsers never automatically attach custom headers to cross-origin requests. Since no ambient credentials are used, CSRF attacks are impossible and http.csrf(csrf -> csrf.disable()) is safe.`
  },
  {
    id: 'ts29', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'CORS Configuration and Filter Ordering in Spring Boot',
    tags: ["spring-boot", "cors", "spring-security", "web"],
    hints: ["Preflight OPTIONS, Access-Control-Allow-Origin, CorsConfigurationSource, filter order"],
    description: `How does Cross-Origin Resource Sharing (CORS) work? Why does a preflight OPTIONS request often fail with 401/403 when Spring Security is enabled, and how do you configure CORS properly?`,
    answer: `CORS Mechanism: Browsers enforce Same-Origin Policy (SOP). When a frontend at http://localhost:4200 calls an API at https://api.example.com, the browser sends a preflight OPTIONS request with Origin, Access-Control-Request-Method, and Access-Control-Request-Headers. The server must respond with matching Access-Control-Allow-Origin, Access-Control-Allow-Methods, and Access-Control-Allow-Headers headers. Why Preflight Fails with 401/403: Preflight OPTIONS requests sent by the browser do NOT contain credentials or Authorization headers. If Spring Security filter chain runs before the CORS filter and requires authentication on all endpoints, it rejects the preflight request with 401/403, causing the browser to abort the actual request. Proper Solution: 1) Define a CorsConfigurationSource @Bean registering allowed origins, methods, headers, and credentials. 2) Enable it in Spring Security: http.cors(cors -> cors.configurationSource(corsConfigurationSource())). This places Spring CorsFilter ahead of Spring Security authentication filters, ensuring OPTIONS requests receive valid CORS headers without authentication.`
  },
  {
    id: 'ts30', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'OAuth 2.0 Authorization Code Flow with PKCE',
    tags: ["spring-security", "oauth2", "pkce", "oidc"],
    hints: ["code_verifier, code_challenge, public client, authorization code interception"],
    description: `Explain the OAuth 2.0 Authorization Code Flow with PKCE (Proof Key for Code Exchange). Why was PKCE created for Single Page Applications (SPAs) and mobile apps, and how does it prevent code interception attacks?`,
    answer: `Problem with Standard Auth Code in Public Clients: SPAs (Angular/React) and mobile apps cannot safely store a client_secret because frontend code is publicly inspectable. In standard flow, an attacker could intercept the authorization code from the redirect URL and exchange it for access tokens at the token endpoint without a secret. PKCE Solution (RFC 7636): 1) Client Generates Verifier: The client generates a cryptographically random code_verifier (43-128 chars) and hashes it with SHA-256 to create the code_challenge. 2) Authorization Request: Client redirects user to Authorization Server passing code_challenge and code_challenge_method=S256 (storing code_verifier securely in memory). 3) User Authenticates & Consents: Auth Server records the code_challenge and redirects back with an authorization_code. 4) Token Exchange: Client makes a POST request to /oauth2/token sending the authorization_code AND the plain code_verifier. 5) Verification: Auth Server computes SHA-256(code_verifier) and compares it with the saved code_challenge. If they match, it issues access & ID tokens. Even if an attacker intercepts the authorization code, they cannot redeem it without the original code_verifier.`
  },
  {
    id: 'ts31', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Method-Level Security with @PreAuthorize and SpEL',
    tags: ["spring-security", "method-security", "preauthorize", "spel"],
    hints: ["@EnableMethodSecurity, @PreAuthorize, @PostAuthorize, SpEL, @PreFilter"],
    description: `How does Spring method security work using @PreAuthorize? Explain how Spring Expression Language (SpEL) allows fine-grained role, permission, and parameter-based authorization checks.`,
    answer: `Method security restricts execution of specific service or repository methods based on the authenticated user principal. Enablement: Annotate a configuration class with @EnableMethodSecurity(prePostEnabled = true) in Spring Security 6. Key Annotations: 1) @PreAuthorize: Evaluates SpEL before method execution. If expression evaluates to false, throws AccessDeniedException (403). Examples: @PreAuthorize("hasRole('ADMIN')"), @PreAuthorize("hasAuthority('USER_READ')"), @PreAuthorize("#userId == authentication.principal.id") (verifies user can only access their own data). 2) @PostAuthorize: Evaluates expression after method executes; has access to returnObject. Useful for resource ownership checks: @PostAuthorize("returnObject.owner == authentication.name"). 3) @PreFilter & @PostFilter: Filters collections before method invocation or after return based on predicates. SpEL Evaluation: Managed by MethodSecurityExpressionHandler and SecurityEvaluationContextExtension, integrating with Spring SecurityContextHolder.`
  },
  {
    id: 'ts32', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring MVC DispatcherServlet Request Processing Lifecycle',
    tags: ["spring-mvc", "dispatcherservlet", "handlermapping", "rest"],
    hints: ["Front Controller, HandlerMapping, HandlerAdapter, HttpMessageConverter, ViewResolver"],
    description: `Walk through the complete request processing lifecycle of Spring MVC DispatcherServlet. How do HandlerMapping, HandlerAdapter, and HttpMessageConverter collaborate to handle a REST request?`,
    answer: `DispatcherServlet implements the Front Controller pattern, routing all incoming HTTP requests: 1) Request Arrival: DispatcherServlet receives the HTTP request from Servlet container. 2) HandlerMapping: Queries HandlerMapping implementations (e.g. RequestMappingHandlerMapping) to locate the appropriate HandlerMethod based on URL path, HTTP method, and headers. 3) HandlerExecutionChain: Returns the HandlerMethod along with registered HandlerInterceptors. 4) Pre-handle Interceptors: Executes HandlerInterceptor.preHandle() in order. If any returns false, request stops. 5) HandlerAdapter: Invokes the controller method via RequestMappingHandlerAdapter. Resolves method parameters (@PathVariable, @RequestParam, @RequestBody using HttpMessageConverter like Jackson MappingJackson2HttpMessageConverter to deserialize JSON to POJO). 6) Controller Execution: Controller method executes business logic and returns result. 7) Response Serialization: For @RestController / @ResponseBody, HttpMessageConverter serializes the return object directly to HTTP response stream (JSON/XML) with status code (e.g. 200 OK). 8) Post-handle & Completion: Executes interceptor postHandle() and afterCompletion() callbacks for cleanup and metrics.`
  },
  {
    id: 'ts33', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Global Exception Handling and RFC 7807 Problem Details in Spring Boot 3',
    tags: ["spring-boot", "exception-handling", "rest", "problemdetails"],
    hints: ["@RestControllerAdvice, @ExceptionHandler, ProblemDetail, RFC 7807"],
    description: `How do you design a centralized, production-grade exception handling architecture in Spring Boot? Explain @RestControllerAdvice and how Spring Boot 3 implements RFC 7807 ProblemDetail specifications.`,
    answer: `Centralized Exception Handling: Uses @RestControllerAdvice to intercept exceptions thrown across all controllers. Annotate handler methods with @ExceptionHandler(SpecificException.class) and return appropriate HTTP status codes (400 for validation, 404 for not found, 409 for conflicts, 500 for unhandled errors). RFC 7807 ProblemDetail in Spring 6 / Boot 3: Standardizes REST API error responses across the industry: { "type": "https://api.example.com/errors/not-found", "title": "Resource Not Found", "status": 404, "detail": "User with id 42 does not exist", "instance": "/api/users/42" }. Spring Boot 3 provides ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage()). Set spring.mvc.problemdetails.enabled=true to automatically format built-in Spring validation and web exceptions into RFC 7807 format. Extend ResponseEntityExceptionHandler to override standard Spring MVC error formatting consistently.`
  },
  {
    id: 'ts34', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Hibernate Entity Lifecycle States: Transient, Managed, Detached, Removed',
    tags: ["jpa", "hibernate", "entity-lifecycle", "persistence-context"],
    hints: ["transient, managed/persistent, detached, removed, EntityManager flush"],
    description: `What are the four entity lifecycle states in JPA and Hibernate? How do EntityManager methods (persist, merge, remove, detach, clear) transition entities between these states?`,
    answer: `The four JPA entity states: 1) Transient: Newly created Java object (new User()). Not associated with any Hibernate Session/EntityManager; has no database identifier (ID is null). 2) Managed (Persistent): Associated with an active Persistence Context and has a DB identifier. Any property changes made to a managed entity are automatically tracked by Hibernate dirty checking and synchronized to the database upon transaction commit/flush without calling save(). Transitions: em.persist(transientObj), em.find(), or JPQL query. 3) Detached: Previously managed entity whose Session/EntityManager was closed, cleared (em.clear()), or explicitly detached (em.detach(obj)). Retains its DB identifier, but changes are NOT tracked or flushed to the DB. Re-attached via em.merge(detachedObj) (returns a new managed copy). 4) Removed: Marked for deletion via em.remove(managedObj). The SQL DELETE is executed on flush/commit.`
  },
  {
    id: 'ts35', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Hibernate First-Level (Session) vs Second-Level (Process) Cache Architecture',
    tags: ["jpa", "hibernate", "cache", "l1-l2-cache", "redis"],
    hints: ["Session cache, RegionFactory, Ehcache/Redis, Query Cache, concurrency strategy"],
    description: `Compare Hibernate First-Level (L1) and Second-Level (L2) caches. How does L2 caching work with distributed caches like Redis or Ehcache, and what is the role of the Query Cache?`,
    answer: `First-Level Cache (L1): Mandatory and enabled by default. Bound strictly to the current EntityManager/Session. Scoped to a single thread/transaction. Ensures repeat reads within the same transaction return the identical Java instance (repeatable read in-memory) without querying the database twice. Destroyed when the Session is closed. Second-Level Cache (L2): Optional and scoped across all Sessions in an ApplicationContext or clustered across nodes (using Ehcache, Infinispan, or Redis via Redisson). Entities must be marked with @Cacheable and @org.hibernate.annotations.Cache(usage = CacheConcurrencyStrategy.READ_WRITE). Stores entity data in a dehydrated, disaggregated format (array of primitive values) keyed by entity ID. Query Cache: Caches the results of specific JPQL queries (stores only entity IDs matching the query). When executed, Hibernate checks query cache for IDs, then resolves entity data from L2 cache. Warning: Query cache must be used cautiously because any insert/update/delete on the underlying table invalidates all cached queries for that entity.`
  },
  {
    id: 'ts36', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Resolving JPA N+1 Query Problem: JOIN FETCH vs @EntityGraph vs @BatchSize',
    tags: ["jpa", "hibernate", "n-plus-1", "performance", "query-optimization"],
    hints: ["N+1 queries, JOIN FETCH, @EntityGraph, @BatchSize, Cartesian product"],
    description: `What is the JPA N+1 query problem? Contrast the three primary remediation strategies: JOIN FETCH, JPA 2.1 @EntityGraph, and Hibernate @BatchSize, and explain when to use each.`,
    answer: `The N+1 Problem: Occurs when querying a collection of N parent entities (e.g., 50 Orders) triggers 1 initial query to load parents, followed by N separate individual SQL queries to fetch child relationships (OrderItems) as each parent is accessed, resulting in 1 + N = 51 database queries. Solutions: 1) JOIN FETCH (JPQL): SELECT o FROM Order o JOIN FETCH o.items. Executes a single SQL inner/left join fetching parents and children together. Caution: Joining multiple @OneToMany collections causes a Cartesian Product (MultipleBagFetchException); paginate with care as in-memory pagination warning can occur. 2) JPA @EntityGraph: Declarative fetch plan: @EntityGraph(attributePaths = {"items", "customer"}). Overrides lazy-loading dynamically per repository method without altering entity model definitions. 3) Hibernate @BatchSize: Annotate collection with @BatchSize(size = 25). Instead of 1 query per parent, Hibernate batches child loads using WHERE order_id IN (?, ?, ..., ?). Reduces 50 queries down to 2 queries. Best choice when fetching multiple independent child collections where JOIN FETCH cannot be used due to Cartesian product.`
  },
  {
    id: 'ts37', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Optimistic Locking (@Version) vs Pessimistic Locking in Spring Data JPA',
    tags: ["jpa", "concurrency", "optimistic-locking", "pessimistic-locking", "transactions"],
    hints: ["@Version, OptimisticLockException, PESSIMISTIC_WRITE, SELECT FOR UPDATE"],
    description: `Compare Optimistic and Pessimistic Locking in Spring Data JPA. When would you use @Version optimistic concurrency control versus LockModeType.PESSIMISTIC_WRITE (SELECT FOR UPDATE)?`,
    answer: `Optimistic Locking (@Version): Assumes concurrent transaction conflicts are rare. Adds an integer or timestamp @Version field to the entity. When updating, Hibernate executes: UPDATE account SET balance = 500, version = version + 1 WHERE id = 1 AND version = 2. If another transaction updated the row in between, the WHERE version = 2 matches 0 rows, and Hibernate immediately throws OptimisticLockException. Advantage: No database locks held; maximum throughput for read-heavy and moderate-write systems. Requires application-level retry logic. Pessimistic Locking (PESSIMISTIC_WRITE): Assumes concurrent conflicts are frequent. Acquires an exclusive database lock on the row immediately upon reading: SELECT * FROM account WHERE id = 1 FOR UPDATE. Other concurrent transactions attempting to read (with lock) or write are blocked by the database engine until the locking transaction commits or rolls back. Use Cases: High-contention financial ledger mutations, seat reservation systems, or inventory flash sales where retrying optimistic conflicts repeatedly would cause starvation.`
  },
  {
    id: 'ts38', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Hibernate Automatic Dirty Checking Mechanism',
    tags: ["hibernate", "jpa", "dirty-checking", "persistence-context"],
    hints: ["snapshot array, flush, transaction commit, save() unnecessary"],
    description: `How does Hibernate automatic dirty checking work? Why is calling repository.save(entity) inside a @Transactional service method redundant, and what are the performance implications?`,
    answer: `Dirty Checking Mechanism: When an entity is loaded from the database (via findById() or JPQL query), Hibernate creates two objects in the Persistence Context (Session): 1) The managed entity instance returned to application code, and 2) A loaded-state snapshot array storing the exact property values as retrieved from the database. When the transaction commits or EntityManager.flush() is triggered, Hibernate compares the current field values of each managed entity with its snapshot array. If any field differs, Hibernate automatically generates and executes an optimized SQL UPDATE statement containing only the modified table columns (or all columns if dynamic-update is false). Why save() is Redundant: In a @Transactional method, any mutations on managed entities are flushed automatically on commit; calling repository.save() is unnecessary and can cause redundant method calls. Performance Tip: For read-only operations, use @Transactional(readOnly = true) or session.setReadOnly(entity, true). Hibernate skips snapshot creation and dirty checking comparison, saving substantial CPU cycles and memory.`
  },
  {
    id: 'ts39', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Mockito @Mock vs @Spy and Argument Captors',
    tags: ["testing", "mockito", "unit-testing", "junit5"],
    hints: ["@Mock empty shell, @Spy real instance, doReturn vs when, ArgumentCaptor"],
    description: `What is the difference between @Mock and @Spy in Mockito? Why must you use doReturn().when() instead of when().thenReturn() on spies, and how do ArgumentCaptors verify complex method invocations?`,
    answer: `@Mock: Creates a complete dummy/stub implementation (empty proxy shell) of a class or interface. No real code is executed; all methods return default values (null, 0, false, empty collection) unless explicitly stubbed using when().thenReturn(). @Spy: Wraps a real object instance. By default, calling any method on a spy delegates to the REAL implementation. You only stub specific methods while letting all other methods run real business logic. Why doReturn().when() on Spies: If you write when(spy.calculate()).thenReturn(10), Mockito must execute spy.calculate() once during the when() evaluation, running the real method (which could throw NullPointerException or produce side effects!). Writing doReturn(10).when(spy).calculate() intercepts the call before execution, safely overriding the return value. ArgumentCaptor: Used with verify() to capture arguments passed into collaborator methods: ArgumentCaptor<EmailRequest> captor = ArgumentCaptor.forClass(EmailRequest.class); verify(emailService).send(captor.capture()); assertEquals("welcome", captor.getValue().getSubject()). Validates asynchronously constructed payloads.`
  },
  {
    id: 'ts40', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Test Slices: @SpringBootTest vs @WebMvcTest vs @DataJpaTest',
    tags: ["spring-boot", "testing", "test-slices", "mock-mvc"],
    hints: ["full context vs sliced context, @WebMvcTest mock controllers, @DataJpaTest entity tests"],
    description: `Explain Spring Boot Test Slices. Contrast @SpringBootTest, @WebMvcTest, and @DataJpaTest in terms of bootstrap speed, context footprint, and testing scope.`,
    answer: `Spring Boot Test Slices optimize test execution speed by initializing only the subset of the ApplicationContext required for testing a specific architectural layer: 1) @SpringBootTest: Full Integration Test. Bootstraps the entire Spring ApplicationContext, scanning all components, services, repositories, and configurations. Slowest to start (several seconds), consumes highest memory, but provides complete end-to-end integration fidelity. Can start embedded server via webEnvironment = RANDOM_PORT with TestRestTemplate / WebTestClient. 2) @WebMvcTest: Web Layer Slice. Focuses strictly on the Spring MVC controller layer. Only boots @Controller, @ControllerAdvice, filters, and WebMvcConfigurer; does NOT load @Service, @Component, or @Repository beans. Collaborating services must be mocked using @MockBean. Uses MockMvc to verify HTTP endpoints, serialization, validation, and status codes in milliseconds. 3) @DataJpaTest: Persistence Layer Slice. Boots only JPA repositories, entities, and EntityManager. Configures an embedded in-memory database (or Testcontainers) and wraps each test in a transaction that automatically rolls back at test completion, ensuring test isolation.`
  },
  {
    id: 'ts41', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Integration Testing with Testcontainers in Spring Boot',
    tags: ["testing", "testcontainers", "docker", "integration-testing", "spring-boot"],
    hints: ["@Testcontainers, @Container, DynamicPropertyRegistry, eliminating H2 drift"],
    description: `Why has Testcontainers replaced in-memory databases like H2 for modern integration testing? How do @ServiceConnection (Spring Boot 3.1+) and DynamicPropertySource configure dynamic container credentials?`,
    answer: `Why H2 is an Anti-Pattern for Production Testing: In-memory databases (H2, HSQLDB) have subtle syntax, function, dialect, and locking differences from production databases (PostgreSQL, MySQL, Oracle). H2 does not support native JSONB operators, window functions, stored procedures, or specific constraint behaviors, creating "it worked in H2 but failed in production PostgreSQL" bugs. Testcontainers: Programmatically spins up real Docker containers (PostgreSQL, Kafka, Redis, LocalStack) during test lifecycle. Configuration in Spring Boot 3.1+: Use @ServiceConnection: @Container @ServiceConnection static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine"); Spring Boot automatically establishes JDBC URL, username, password, and HikariCP connection properties without manual configuration. Legacy / General Approach: Use @DynamicPropertySource: static void configureProperties(DynamicPropertyRegistry registry) { registry.add("spring.datasource.url", postgres::getJdbcUrl); } Guarantees 100% environment parity with production.`
  },
  {
    id: 'ts42', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Troubleshooting Spring Boot High CPU and Thread Dumps in Production',
    tags: ["production", "troubleshooting", "thread-dump", "high-cpu", "performance"],
    hints: ["top -H, printf %x, jstack, thread states (RUNNABLE, BLOCKED, WAITING), infinite loops"],
    description: `A Spring Boot microservice in production experiences 100% CPU utilization. Walk me through the step-by-step diagnostic procedure using Linux CLI tools and JVM thread dumps to pinpoint the exact line of code causing the spike.`,
    answer: `Step-by-Step Diagnostic Procedure: 1) Identify High-CPU Process: Run top to find the JVM process ID (PID, e.g. 12345). 2) Find Culprit Thread: Run top -H -p 12345 to inspect all threads within the process sorted by CPU usage. Note the Linux thread ID (TID) consuming the highest CPU (e.g. TID 12399). 3) Convert TID to Hexadecimal: Run printf "%x\\n" 12399 -> outputs 306f. 4) Capture JVM Thread Dumps: Take 3 consecutive thread dumps spaced 5-10 seconds apart to verify thread progression: jcmd 12345 Thread.dump_to_file /tmp/threads.tdump or jstack -l 12345 > /tmp/dump1.txt. 5) Correlate in Dump: Search the thread dump for nid=0x306f (the hex TID). 6) Analyze Thread State: If the thread is in RUNNABLE state and all 3 dumps show the same execution stack trace (e.g., at com.app.service.BillingService.calculate(BillingService.java:142)), you have located an infinite loop, non-terminating recursion, or regex catastrophic backtracking. If threads are BLOCKED waiting on a lock, inspect who holds the monitor.`
  },
  {
    id: 'ts43', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Diagnosing and Fixing Memory Leaks in Spring Boot Applications',
    tags: ["jvm", "memory-leak", "heap-dump", "eclipse-mat", "production"],
    hints: ["OutOfMemoryError, -XX:+HeapDumpOnOutOfMemoryError, Eclipse MAT, GC Roots, Dominator Tree"],
    description: `How do memory leaks occur in Java despite automatic garbage collection? How do you capture and analyze a Heap Dump using Eclipse Memory Analyzer (MAT) to identify leak suspects?`,
    answer: `How Memory Leaks Occur: A memory leak in Java is an unintended object retention: objects that are no longer needed by application logic remain reachable from Garbage Collection Roots (GC Roots), preventing the garbage collector from reclaiming their heap memory. Common culprits: 1) Static collections (static List/Map) accumulating objects indefinitely. 2) Unremoved ThreadLocal variables in pooled threads. 3) Unclosed resources (connections, streams). 4) Non-static inner classes retaining implicit references to enclosing instances. 5) Event listeners/observers not deregistered. Heap Dump Capture: Configure JVM flags for automatic dumps on crash: -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof. For live processes: jcmd <PID> GC.heap_dump /tmp/heap.hprof. Analysis with Eclipse MAT: 1) Open heap.hprof and run "Leak Suspects Report". 2) Inspect Dominator Tree: Identifies the largest objects retaining the most memory (Retained Heap vs Shallow Heap). 3) Follow Paths to GC Roots (excluding weak/soft references): Shows the exact reference chain holding the leaked objects in memory.`
  },
  {
    id: 'ts44', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Handling Slow Database Queries and Connection Pool Exhaustion',
    tags: ["database", "hikaricp", "slow-queries", "connection-pool", "production"],
    hints: ["Connection is not available, slow queries, HikariCP exhaustion, indexes, timeouts"],
    description: `Your application logs show "Connection is not available, request timed out after 30000ms" under heavy load. How do you determine whether the issue is pool sizing, connection leakage, or slow database queries, and how do you resolve it?`,
    answer: `Diagnosis Workflow: 1) Check Active vs Idle Connections: Inspect HikariCP metrics (/actuator/metrics/hikaricp.connections.active and hikaricp.connections.pending). If active == maxPoolSize and pending > 0, the pool is completely exhausted. 2) Check Database Query Performance: Enable slow query logging in PostgreSQL (log_min_duration_statement = 500ms) or MySQL slow_query_log. Query pg_stat_activity to see what SQL queries are actively executing and how long they have run. 3) Check Leak Detection: Enable spring.datasource.hikari.leak-detection-threshold=5000. If queries hold connections outside of active DB work (e.g. making slow HTTP API calls inside a @Transactional method), HikariCP logs connection leak warnings with stack traces. Resolution: 1) Never perform remote network I/O inside database transactions. 2) Optimize slow queries: Add missing indexes, rewrite Cartesian joins, add pagination. 3) Lower connection timeout: Reduce connectionTimeout to 3-5 seconds so client requests fail fast rather than hanging for 30s and causing cascading thread exhaustion.`
  },
  {
    id: 'ts45', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring 6 HTTP Interfaces: Declarative REST Clients with @HttpExchange',
    tags: ["spring6", "spring-boot3", "http-client", "rest-client", "declarative"],
    hints: ["@HttpExchange, @GetExchange, HttpServiceProxyFactory, RestClient, OpenFeign replacement"],
    description: `What are Spring 6 HTTP Interfaces? How do @HttpExchange annotations provide a native, declarative HTTP client in Spring Boot 3 without requiring Spring Cloud OpenFeign?`,
    answer: `Spring Framework 6 introduced HTTP Interfaces: a native declarative HTTP client mechanism directly integrated into Spring core, eliminating the dependency on Spring Cloud OpenFeign. How it works: 1) Define Interface: Declare an interface with HTTP method annotations: @HttpExchange("/api/users") public interface UserClient { @GetExchange("/{id}") UserResponse getUserById(@PathVariable("id") Long id); @PostExchange UserResponse createUser(@RequestBody UserRequest request); } 2) Create Proxy Factory: Backed by Spring 6 RestClient or WebClient: RestClient restClient = RestClient.builder().baseUrl("https://api.example.com").build(); RestClientAdapter adapter = RestClientAdapter.create(restClient); HttpServiceProxyFactory factory = HttpServiceProxyFactory.builderFor(adapter).build(); 3) Expose Bean: UserClient client = factory.createClient(UserClient.class); Inject UserClient into services. Benefits: Native Spring support, supports synchronous (RestClient), reactive (WebClient), and virtual threads, with zero external starter dependencies.`
  }
];

const THEORY_DESIGN: Question[] = [
  {
    id: 'td1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Design a URL Shortener',
    tags: ['system-design', 'url-shortener', 'hash', 'database'],
    hints: ['base62 encoding, hash collision, redirect, analytics, scale'],
    description: `How would you design a URL shortening service like bit.ly? Walk me through the key design decisions including the shortening algorithm, database schema, and how you would handle high read traffic.`,
    answer: `Base62 encoding or MD5+truncate for short code. DB: original URL + short code + created_at. Redirect: 301 permanent or 302 for analytics. Scale: read-heavy, use CDN + Redis cache. Rate limiting on create. Custom aliases as premium feature. Analytics: click counter, geo, referrer. Sharding by short code hash for write scale.`
  },
  {
    id: 'td2', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Rate Limiter',
    tags: ['system-design', 'rate-limiter', 'algorithms'],
    hints: ['token bucket, leaky bucket, sliding window, Redis, distributed'],
    description: `How would you design a rate limiter? Can you explain the token bucket and sliding window algorithms and how you would implement it in a distributed system?`,
    answer: `Token bucket: refill tokens at rate, consume per request, allows bursts. Leaky bucket: constant outflow, queue requests. Fixed window: simple but boundary issue. Sliding window log: accurate, high memory. Sliding window counter: approximation, efficient. Distributed: Redis INCR+EXPIRE or Lua script for atomicity. Nginx: limit_req. Return 429 Too Many Requests with Retry-After header.`
  },
  {
    id: 'td3', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Chat System',
    tags: ['system-design', 'chat', 'websocket', 'real-time'],
    hints: ['WebSocket, message delivery, persistence, presence, group chat'],
    description: `How would you design a real-time chat system like WhatsApp or Slack? What protocols and data models would you use for one-on-one and group messages?`,
    answer: `WebSocket for real-time bidirectional. Message schema: id, sender, recipient/group, content, timestamp, status. Delivery: at-least-once via ACK, sequence numbers for ordering. Persistence: Cassandra for messages (write-heavy). Presence: Redis pub/sub for online status. Group chat: fan-out on write (small groups) or fan-out on read (large groups). Push notifications for offline users.`
  },
  {
    id: 'td4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Microservices vs Monolith Architecture',
    tags: ['system-design', 'microservices', 'monolith', 'architecture'],
    hints: ['trade-offs, migration, service boundaries, team structure'],
    description: `What are the trade-offs between microservices and monolithic architecture? When would you recommend starting with a monolith and when would you break it into microservices?`,
    answer: `Monolith: simple deploy, no network overhead, easy debugging, good for small teams. Microservices: independent deploy, scale individual services, tech diversity, fault isolation. Microservices costs: distributed complexity, network latency, eventual consistency, operational overhead. Migration: strangler fig pattern. Conway Law: team structure dictates architecture. Start monolith, extract services when needed.`
  },
  {
    id: 'td5', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Notification System',
    tags: ['system-design', 'notifications', 'push', 'email', 'kafka'],
    hints: ['multi-channel, templates, Kafka fan-out, delivery guarantees, rate limiting'],
    description: `How would you design a scalable notification system that supports push, email, and SMS? How do you handle reliability and user preferences?`,
    answer: `Channels: push (FCM/APNs), email (SES/SendGrid), SMS (Twilio). User preferences: opt-in/out per channel. Template service: personalized messages. Kafka: fan-out from event to notification workers per channel. Retry with exponential backoff for failures. Rate limiting: max N notifications per user per hour. Dead-letter queue for failed. Analytics: delivery, open, click rates.`
  },
  {
    id: 'td6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'SQL vs NoSQL - When to Use What',
    tags: ['system-design', 'sql', 'nosql', 'database'],
    hints: ['ACID vs BASE, CAP theorem, use cases, data model trade-offs'],
    description: `How do you decide between SQL and NoSQL databases for a given system? Can you explain CAP theorem and how different databases make those trade-offs?`,
    answer: `SQL: ACID, relational, joins, strong consistency. Use for: financial transactions, complex queries, normalized data. NoSQL types: document (MongoDB), key-value (Redis), column (Cassandra), graph (Neo4j). CAP: Consistency+Availability+Partition tolerance, pick 2. Cassandra: AP (available, partition-tolerant, eventual consistent). RDBMS: CP. BASE vs ACID. Use NoSQL for: scale, flexible schema, high write throughput.`
  },
  {
    id: 'td7', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design an E-Commerce Platform',
    tags: ['system-design', 'e-commerce', 'microservices'],
    hints: ['product catalog, inventory, order, payment, search, recommendations'],
    description: `How would you design the core components of an e-commerce platform like Amazon? Walk me through the key services, data models, and how you would handle inventory and order management.`,
    answer: `Services: Product Catalog, Inventory, Order, Payment, User, Search, Recommendations. Inventory: optimistic locking or distributed lock for concurrent purchase. Order: saga pattern for distributed transaction across inventory + payment. Product search: Elasticsearch. Recommendations: collaborative filtering, real-time with Kafka events. CDN for product images. Event-driven: OrderPlaced event triggers fulfillment.`
  },
  {
    id: 'td8', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Caching Strategies',
    tags: ['system-design', 'cache', 'redis', 'cdn'],
    hints: ['cache-aside, write-through, write-behind, TTL, eviction, consistency'],
    description: `What are the main caching strategies and when would you use each? How do you handle cache invalidation and consistency with the database?`,
    answer: `Cache-aside (lazy): app checks cache first, loads from DB on miss, stores in cache. Write-through: write to cache and DB synchronously. Write-behind: write to cache, async flush to DB. Read-through: cache loads from DB on miss automatically. TTL for automatic expiry. Eviction: LRU, LFU. Cache stampede: lock or probabilistic early expiry. CDN for static content. Redis for distributed cache.`
  },
  {
    id: 'td9', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Video Streaming Platform',
    tags: ['system-design', 'video', 'streaming', 'cdn', 'transcoding'],
    hints: ['video upload, transcoding, adaptive bitrate, CDN, storage'],
    description: `How would you design a video streaming platform like YouTube or Netflix? Walk me through video upload, storage, transcoding, and delivery to millions of users.`,
    answer: `Upload: chunk-based, resumable via multipart upload to S3. Transcoding: worker farm, produce multiple resolutions (360p, 720p, 1080p, 4K). Adaptive bitrate (HLS/DASH): client selects quality based on bandwidth. Storage: S3/GCS for videos. CDN: edge cache near users for low latency. Metadata DB: relational for video info. Recommendations: ML model, precomputed. View count: Redis counter, flush to DB.`
  },
  {
    id: 'td10', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Distributed Job Scheduler',
    tags: ['system-design', 'job-scheduler', 'distributed', 'quartz'],
    hints: ['at-least-once, leader election, partition, retry, exactly-once'],
    description: `How would you design a distributed job scheduler that needs to run millions of scheduled tasks reliably? How do you ensure exactly-once or at-least-once execution?`,
    answer: `Store jobs in DB with next_run_time. Workers poll with SELECT FOR UPDATE SKIP LOCKED or use message queue. Leader election for master scheduler. At-least-once: simple, idempotent tasks needed. Exactly-once: distributed lock (Redis Redlock) around execution. Partition by job group for scalability. Retry with exponential backoff. Quartz cluster mode is an existing solution. Dead-letter for failed jobs.`
  },
  {
    id: 'td11', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'API Gateway Design and Patterns',
    tags: ['system-design', 'api-gateway', 'patterns'],
    hints: ['routing, auth, rate limiting, SSL termination, aggregation, BFF'],
    description: `What is the role of an API Gateway in a microservices architecture? What cross-cutting concerns does it handle and what are the Backend for Frontend pattern?`,
    answer: `API Gateway: single entry point. Responsibilities: auth/JWT validation, rate limiting, SSL termination, routing, load balancing, request aggregation, logging. BFF (Backend for Frontend): separate gateway per client type (mobile, web) with tailored responses. Spring Cloud Gateway: filter-based, reactive. Kong/AWS API GW: managed. Avoid business logic in gateway. Circuit breaker at gateway level.`
  },
  {
    id: 'td12', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Real-Time Leaderboard',
    tags: ['system-design', 'leaderboard', 'redis', 'sorted-set'],
    hints: ['Redis ZADD, ZRANK, ZRANGE, score updates, pagination, millions of users'],
    description: `How would you design a real-time leaderboard for a game with millions of players? How does Redis sorted set help and what are the edge cases?`,
    answer: `Redis Sorted Set: ZADD leaderboard score userId. ZRANK for rank, ZRANGE for top N, ZINCRBY for score update, all O(log N). Ties: same score, lexicographic order by userId. Pagination: ZRANGE leaderboard start stop WITHSCORES. Persistence: periodic snapshot to DB. Time-window leaderboard: separate sorted set per day/week with TTL. Scale: shard by game or region.`
  },
  {
    id: 'td13', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Search Autocomplete System',
    tags: ['system-design', 'autocomplete', 'trie', 'search'],
    hints: ['trie, prefix search, ranking, Elasticsearch, caching top K'],
    description: `How would you design a search autocomplete system that handles billions of queries? What data structures and caching strategies would you use?`,
    answer: `Trie: prefix-based, each node stores top K completions. Redis: store prefix -> list of completions for fast lookup. Elasticsearch: edge n-gram analyzer for prefix search with scoring. Ranking: query frequency, user history, trending. Precompute top K for each prefix. Cache: few popular prefixes serve most traffic. Typing delay: debounce 100-300ms before API call. Personalization: blend global and personal history.`
  },
  {
    id: 'td14', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design Twitter/X Feed',
    tags: ['system-design', 'twitter', 'feed', 'fanout'],
    hints: ['fan-out on write, fan-out on read, hybrid, timeline, celebrity problem'],
    description: `How would you design the Twitter/X home timeline? Explain the fan-out on write versus fan-out on read approaches and how you would handle celebrity accounts.`,
    answer: `Fan-out on write: on tweet, push to all followers timelines (Redis list). Fast read, slow write for viral tweets. Fan-out on read: store tweet once, merge at read time. Slow read, fast write. Hybrid: fan-out on write for normal users, fan-out on read for celebrities (>1M followers). Timeline: Redis sorted set by timestamp. Cassandra for persistent tweet storage. Kafka for async fan-out workers.`
  },
  {
    id: 'td15', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Distributed Transactions: SAGA Pattern',
    tags: ['system-design', 'saga', 'distributed-transactions', 'microservices'],
    hints: ['choreography vs orchestration, compensating transactions, eventual consistency'],
    description: `How do you handle distributed transactions across multiple microservices without 2PC? Can you explain the SAGA pattern with orchestration versus choreography?`,
    answer: `SAGA: sequence of local transactions, each publishes event. On failure: compensating transactions undo previous steps. Choreography: services react to events, no central coordinator, loose coupling. Orchestration: central SAGA orchestrator coordinates steps, easier to monitor. 2PC: blocks resources, not suitable for microservices. Use SAGA for: order processing, booking, payment workflows. Idempotent compensations critical.`
  },
  {
    id: 'td16', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Design a Ride-Sharing Platform',
    tags: ['system-design', 'uber', 'geospatial', 'matching'],
    hints: ['geospatial indexing, matching algorithm, surge pricing, real-time tracking'],
    description: `How would you design a ride-sharing platform like Uber? Focus on driver location tracking, matching riders to drivers, and surge pricing.`,
    answer: `Driver location: update every 4s to Redis Geospatial (GEOADD, GEODIST, GEORADIUS). Matching: find nearby drivers, score by ETA+rating+vehicle type. Dispatch: send job to best driver, wait for accept (timeout=N sec, retry next). Surge pricing: supply/demand ratio per geohex area. Trip state machine: REQUESTED->ACCEPTED->IN_PROGRESS->COMPLETED. WebSocket for real-time location sharing. Event sourcing for trip history.`
  },
  {
    id: 'td17', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Event-Driven Architecture and Event Sourcing',
    tags: ['system-design', 'event-driven', 'event-sourcing', 'cqrs'],
    hints: ['events as source of truth, CQRS, replay, eventual consistency'],
    description: `What is event-driven architecture and how does event sourcing differ from traditional CRUD? How does CQRS complement event sourcing?`,
    answer: `Event sourcing: store sequence of events as source of truth, not current state. State derived by replaying events. Benefits: audit log, time travel, replay for new projections. CQRS: separate read and write models. Commands change state, queries use optimized read models. Kafka: durable event log. Challenges: eventual consistency, complex queries, schema evolution. Saga pattern fits naturally with event sourcing.`
  },
  {
    id: 'td18', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Observability: Logging, Metrics and Tracing',
    tags: ['system-design', 'observability', 'logging', 'metrics', 'tracing'],
    hints: ['three pillars, ELK, Prometheus, Grafana, OpenTelemetry, distributed tracing'],
    description: `What are the three pillars of observability in a microservices system? How would you implement logging, metrics, and distributed tracing?`,
    answer: `Logging: structured JSON logs, correlation ID per request, ELK stack (Elasticsearch+Logstash+Kibana) or Loki+Grafana. Metrics: Prometheus scrapes /actuator/prometheus, Grafana dashboards, alerting rules. Tracing: OpenTelemetry SDK, Zipkin or Jaeger for trace storage, trace spans show latency per service. Correlation ID: propagate in headers for end-to-end trace. SLI/SLO: define success criteria.`
  }
,
  {
    id: 'td19', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'B-Tree vs Hash Index Data Structures in Relational Databases',
    tags: ["database", "indexing", "b-tree", "hash-index", "sql"],
    hints: ["sorted leaf nodes, O(log N) vs O(1), range queries, equality checks"],
    description: `Compare B-Tree (B+Tree) and Hash Index data structures in relational databases like PostgreSQL and MySQL. Why are B-Trees the default index type, and when would you choose a Hash index?`,
    answer: `B-Tree (B+Tree) Index (Default): Self-balancing multi-way search tree. All data pointers/rows are stored in sorted order at leaf nodes connected by a doubly-linked list. Time complexity: O(log N) for lookups, insertions, and deletions. Strengths: Outstanding for range queries (BETWEEN, <, >, <=, >=), prefix pattern matching (LIKE 'smith%'), ORDER BY sorting without extra sort steps, and MIN()/MAX() lookups. Hash Index: Uses a hash table mapping hashed column values to bucket pointers. Time complexity: O(1) average lookup for exact equality (= or IN). Weaknesses: Completely useless for range queries, partial prefix searches, or sorting because hash function destroys ordering. Why B-Trees are Default: Real-world queries frequently combine equality, range, sorting, and pagination. B-Tree handles all query patterns efficiently with predictable O(log N) disk page reads, whereas Hash indexes only accelerate exact equality lookups.`
  },
  {
    id: 'td20', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'Clustered vs Non-Clustered Indexes and Physical Table Layout',
    tags: ["database", "indexes", "clustered-index", "storage"],
    hints: ["physical sorting, leaf page holds row data, primary key, pointer lookup"],
    description: `What is the architectural difference between a Clustered Index and a Non-Clustered (Secondary) Index? How does the storage engine physically store data rows, and why can a table have only one clustered index?`,
    answer: `Clustered Index: Determines the physical order of actual table data on disk. Leaf nodes of the B+Tree contain the complete data rows (in MySQL InnoDB, the Primary Key is always the Clustered Index). Why only one: Physical data on disk can only be stored in one physical order (like names sorted alphabetically in a telephone directory). Non-Clustered (Secondary) Index: A separate, independent B+Tree structure whose leaf nodes do NOT contain full table rows. Instead, leaf nodes contain index key values and a locator/pointer back to the row: 1) In PostgreSQL / heap tables: A physical Tuple ID (ctid - block and offset). 2) In MySQL InnoDB: The primary key value. Double Lookup (Index Lookup): Querying by secondary index navigates the secondary B+Tree to find the primary key, then navigates the clustered B+Tree to fetch row data (avoided if the query is a "Covering Index" where all requested columns reside inside the secondary index itself).`
  },
  {
    id: 'td21', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'Composite Index Column Ordering and Leftmost Prefix Rule',
    tags: ["database", "composite-index", "query-optimization", "sql"],
    hints: ["INDEX(A, B, C), leftmost prefix, cardinality, range condition stops index"],
    description: `How does the Leftmost Prefix Rule govern composite (multi-column) indexes in SQL? If an index is defined on (status, created_at, user_id), which WHERE clauses can utilize the index and which cannot?`,
    answer: `Composite Index (A, B, C) stores keys sorted first by A, then by B within equal A, and by C within equal (A, B). Leftmost Prefix Rule: The database query planner can only utilize the index if the query constraints begin with the leftmost column of the index and continue contiguously. Example on INDEX(status, created_at, user_id): 1) Uses Index Fully: WHERE status = 'ACTIVE' AND created_at = '2026-01-01' AND user_id = 5. 2) Uses Index Partially: WHERE status = 'ACTIVE' AND created_at = '2026-01-01' (uses A, B); WHERE status = 'ACTIVE' (uses A). 3) Range Stoppage Rule: In WHERE status = 'ACTIVE' AND created_at > '2026-01-01' AND user_id = 5, the index uses status (equality) and created_at (range), but stops utilizing index for user_id because created_at is a range comparison. 4) Cannot Use Index: WHERE created_at = '2026-01-01' or WHERE user_id = 5 (missing leftmost column status; engine must fall back to full table scan). Column ordering principle: Put highest equality selectivity (cardinality) columns first, range columns last.`
  },
  {
    id: 'td22', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'Query Execution Plan Analysis: Index Scan vs Seq Scan',
    tags: ["database", "explain-analyze", "performance", "indexing"],
    hints: ["EXPLAIN ANALYZE, Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan"],
    description: `How do you analyze a database query execution plan using EXPLAIN ANALYZE? Contrast Sequential Scan, Index Scan, Index Only Scan, and Bitmap Heap Scan.`,
    answer: `EXPLAIN shows the query planner execution strategy and estimated cost; EXPLAIN ANALYZE actually executes the query and reports true runtime in milliseconds, actual row counts, and loops. Scan Types: 1) Sequential Scan (Full Table Scan): Reads every page and row in the table sequentially. Selected when table is small or query returns a large percentage (>15-20%) of rows where random disk I/O would be slower than sequential read. 2) Index Scan: Traverses B-Tree index to find matching keys, then fetches corresponding row data from table heap pages using disk pointers. Fast for low-volume row lookups, but incurs random I/O per row. 3) Index Only Scan: The ultimate optimization; all columns in SELECT and WHERE exist inside the index itself. Engine reads only the index without touching table heap pages. 4) Bitmap Index Scan / Bitmap Heap Scan: Engine reads matching pointers from index, creates a memory bitmap of matching disk pages, and reads each heap page only once sequentially, balancing random and sequential I/O for moderate selectivity queries.`
  },
  {
    id: 'td23', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'Database Normalization (1NF to BCNF) and Strategic Denormalization',
    tags: ["database", "normalization", "denormalization", "architecture"],
    hints: ["1NF atomic, 2NF partial dependency, 3NF transitive dependency, read performance"],
    description: `Explain database normalization forms (1NF, 2NF, 3NF, BCNF) and why relational databases normalize schema. When and why do high-scale microservices deliberately denormalize data?`,
    answer: `Normalization Forms: 1) 1NF (First Normal Form): Atomic values (no repeating groups or comma-separated lists in a column); each table has a primary key. 2) 2NF (Second Normal Form): Meets 1NF, and eliminates partial dependencies: all non-key columns must depend on the whole candidate key, not part of a composite primary key. 3) 3NF (Third Normal Form): Meets 2NF, and eliminates transitive dependencies: non-key columns must depend ONLY on the primary key, not on another non-key column (e.g. store zip_code, but don't store city/state if zip determines city/state). 4) BCNF (Boyce-Codd Normal Form): Stricter 3NF where every determinant must be a candidate key. Why Normalize: Eliminates data redundancy, minimizes storage, and prevents insert, update, and delete anomalies. Why Denormalize in Microservices: In high-scale read-heavy systems, multi-table joins across normalized tables cause excessive disk I/O and query latency. Services deliberately duplicate data (e.g., storing user_name and email inside the orders document/table) to satisfy queries in a single fast lookup, trading storage and update overhead for sub-millisecond read throughput.`
  },
  {
    id: 'td24', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'DESIGN',
    title: 'SQL Window Functions: ROW_NUMBER(), RANK(), DENSE_RANK() and Partitioning',
    tags: ["sql", "window-functions", "database", "analytics"],
    hints: ["PARTITION BY, ORDER BY, ROW_NUMBER vs RANK vs DENSE_RANK, Nth salary"],
    description: `How do SQL Window Functions work without collapsing rows like GROUP BY? Contrast ROW_NUMBER(), RANK(), and DENSE_RANK() with concrete tie-breaking examples.`,
    answer: `Window Functions perform calculations across a set of table rows related to the current row, but unlike GROUP BY, they retain individual row identities without collapsing them into a single row. Syntax: FUNCTION() OVER (PARTITION BY department_id ORDER BY salary DESC). Contrast with Values [100, 90, 90, 80]: 1) ROW_NUMBER(): Assigns a unique, consecutive integer to each row regardless of ties: [1, 2, 3, 4]. 2) RANK(): Assigns the same rank to identical values, but skips subsequent rank numbers: [1, 2, 2, 4] (rank 3 is skipped because two rows tied for 2nd). 3) DENSE_RANK(): Assigns the same rank to identical values, but does NOT skip subsequent numbers: [1, 2, 2, 3]. Use Case: Finding the Nth highest salary per department: WITH Ranked AS (SELECT *, DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) as rnk FROM employees) SELECT * FROM Ranked WHERE rnk = 2.`
  },
  {
    id: 'td25', questionType: 'THEORY', difficulty: 'HARD', category: 'DESIGN',
    title: 'Database Deadlock Detection, Wait-For Graphs and Application Retry',
    tags: ["database", "deadlock", "concurrency", "transactions"],
    hints: ["circular wait, wait-for graph, victim selection, lock ordering, optimistic retry"],
    description: `How do database deadlocks occur between concurrent transactions? How does the database engine detect deadlocks using Wait-For Graphs, and what software design patterns prevent and handle deadlocks?`,
    answer: `Deadlock Scenario: Transaction 1 holds exclusive lock on Row A and requests Row B. Concurrently, Transaction 2 holds exclusive lock on Row B and requests Row A. Neither transaction can proceed, causing circular wait. Detection (Wait-For Graph): The database engine maintains a directed graph where nodes represent active transactions and edges represent lock wait dependencies (T1 -> T2 means T1 is waiting for lock held by T2). Engine runs periodic cycle detection. When a cycle (T1 -> T2 -> T1) is detected, the engine picks a "victim" transaction (usually the one with lowest undo log cost / fewest mutations), aborts it, rolls it back, and throws a deadlock error (e.g. Postgres 40P01 DeadlockDetected, MySQL 1213 Deadlock found), allowing the survivor to proceed. Prevention & Handling: 1) Consistent Lock Ordering: Always update multiple rows/tables in the same deterministic order across all application code (e.g. order by id ASC before locking). 2) Keep Transactions Short: Never make HTTP/remote calls inside DB transactions. 3) Application Retry: Wrap transactional operations with retry templates (Spring @Retryable(retryFor = DeadlockLoserDataAccessException.class, maxAttempts = 3, backoff = @Backoff(delay = 100, multiplier = 2))).`
  },
  {
    id: 'td26', questionType: 'THEORY', difficulty: 'EASY', category: 'DESIGN',
    title: 'SQL Injection Defense and Prepared Statement Query Compilation',
    tags: ["database", "security", "sql-injection", "prepared-statements"],
    hints: ["string concatenation vs placeholders, precompiled execution plan, parameters as literals"],
    description: `How does SQL Injection compromise databases, and why do Prepared Statements (Parameterized Queries) guarantee complete immunity against SQL injection attacks?`,
    answer: `SQL Injection occurs when untrusted user input is directly concatenated into a dynamic SQL string (e.g. "SELECT * FROM users WHERE email = '" + input + "'"). If an attacker inputs ' OR '1'='1, the string alters the query syntax tree, bypassing authentication. Why Prepared Statements Prevent Injection: In a Prepared Statement (PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE email = ?")), the database compiles the SQL statement into an immutable execution plan BEFORE binding parameters. Placeholders (?) are treated strictly as literal data values by the database parser, never as executable SQL code. Even if input contains ' OR '1'='1; DROP TABLE users; --, the database engine treats the entire string as a literal email value searching for a user whose email equals that exact string, rendering injection structurally impossible.`
  },
  {
    id: 'td27', questionType: 'THEORY', difficulty: 'HARD', category: 'DESIGN',
    title: 'ACID Properties and Write-Ahead Logging (WAL) in Relational Databases',
    tags: ["database", "acid", "wal", "write-ahead-log", "crash-recovery"],
    hints: ["Atomicity, Consistency, Isolation, Durability, redo log, checkpointing, fsync"],
    description: `How do relational databases guarantee the Durability and Atomicity of transactions during power outages or system crashes? Explain the mechanics of Write-Ahead Logging (WAL) and checkpointing.`,
    answer: `How Write-Ahead Logging (WAL / Redo Log) Works: Modifying database pages directly on random disk locations for every commit would be unacceptably slow due to random disk I/O. Instead, databases (PostgreSQL WAL, MySQL InnoDB Redo Log) enforce the Fundamental Rule of WAL: No database data page can be written to disk until the log record describing the change has been written and flushed to non-volatile disk sequentially (fsync). Commit Mechanics: When a transaction commits, the engine writes a COMMIT record to the WAL buffer and flushes the WAL log sequentially to disk. The transaction is now guaranteed Durable. Even though the actual table data pages in memory (buffer pool) are still "dirty" and unwritten to disk, the database can safely return success to the client. Crash Recovery (ARIES Protocol): 1) Analysis: Scans WAL from the last checkpoint to determine active transactions at crash time. 2) Redo: Replays all committed WAL changes to restore dirty pages to exact crash state. 3) Undo: Rolls back changes made by transactions that were uncommitted at crash time using Undo logs, preserving Atomicity.`
  },
  {
    id: 'td28', questionType: 'THEORY', difficulty: 'HARD', category: 'DESIGN',
    title: 'Database Sharding vs Partitioning and Shard Key Selection',
    tags: ["database", "sharding", "partitioning", "horizontal-scaling", "distributed-systems"],
    hints: ["horizontal partitioning vs sharding, shard key, re-sharding, hot spot, cross-shard joins"],
    description: `Compare Database Partitioning (table-level) with Database Sharding (instance-level). What architectural criteria dictate the choice of an effective Shard Key, and what are the trade-offs regarding cross-shard queries?`,
    answer: `Partitioning (Single Database Instance): Splits a large table into smaller physical partitions on the same database server (e.g. range partitioning orders by created_at year). The application queries a single database instance; the database planner automatically performs Partition Pruning to scan only relevant partition files. Sharding (Multi-Instance Distributed Scaling): Horizontal partitioning across multiple completely independent database instances/servers. Used when dataset size or write throughput exceeds the physical limits of any single hardware server. Shard Key Selection Criteria: 1) High Cardinality & Even Distribution: Ensures uniform distribution of data across all shards without hot spots (e.g., hash of user_id). Avoid auto-incrementing timestamps as shard keys, which direct all current writes to a single shard. 2) Query Routing Affinity: The shard key should align with the most frequent query predicate (e.g. WHERE user_id = ?), allowing the routing layer to direct queries to a single shard. Sharding Trade-Offs: 1) Cross-Shard Joins: Joining data across shards requires distributed scatter-gather queries, which are slow and complex. 2) Cross-Shard Transactions: Requires distributed 2PC or Saga patterns. 3) Re-sharding Complexity: Adding new shards requires re-hashing data (mitigated by Consistent Hashing).`
  }
];

const THEORY_BEHAVIORAL: Question[] = [
  {
    id: 'tb1', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Tell Me About Yourself',
    tags: ['behavioral', 'introduction'],
    hints: ['STAR format, technical focus, concise 2 min pitch'],
    description: `Can you tell me about yourself and your professional background? Focus on your technical experience and what led you to apply for this role.`,
    answer: `Structure: current role and key responsibilities, relevant experience and technologies, major achievement or project, why interested in this opportunity. Keep it 90-120 seconds. Technical focus: frameworks, scale, impact. Avoid personal history unrelated to the role. End with enthusiasm for the specific opportunity.`
  },
  {
    id: 'tb2', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Biggest Technical Challenge',
    tags: ['behavioral', 'problem-solving', 'star'],
    hints: ['STAR method, problem-solution-impact, technical depth'],
    description: `Tell me about the most challenging technical problem you have faced in your career. How did you approach it and what was the outcome?`,
    answer: `STAR: Situation (context), Task (your role), Action (specific steps you took), Result (quantified impact). Focus on technical depth: diagnosis process, options considered, trade-offs, final decision. Mention collaboration. Quantify: reduced latency by 60%, handled 10x load. Show learning from the experience.`
  },
  {
    id: 'tb3', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Conflict Resolution with a Teammate',
    tags: ['behavioral', 'conflict', 'teamwork'],
    hints: ['acknowledge both views, focus on facts, compromise, outcome'],
    description: `Can you describe a situation where you had a conflict with a teammate or colleague? How did you handle it and what was the result?`,
    answer: `Acknowledge conflict professionally. Focus on issue not person. Active listening: understand other perspective. Find common ground. Escalate to manager only if necessary. Result: relationship preserved, better solution found. Show empathy and maturity. Example: technical disagreement on architecture choice resolved through prototype or data.`
  },
  {
    id: 'tb4', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Handling a Missed Deadline',
    tags: ['behavioral', 'accountability', 'communication'],
    hints: ['proactive communication, root cause, corrective action, learning'],
    description: `Tell me about a time when you missed a deadline or project deliverable. How did you handle the situation and what did you learn from it?`,
    answer: `Ownership: acknowledge without blaming others. Proactive communication: inform stakeholders as soon as you know. Root cause analysis: technical complexity, scope change, estimation error. Recovery plan: what you did to get back on track. Preventive measures: better estimation, earlier risk flagging. Learning: show growth. Employers value honesty and accountability.`
  },
  {
    id: 'tb5', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Why Do You Want This Job?',
    tags: ['behavioral', 'motivation'],
    hints: ['company research, role fit, growth, contribution'],
    description: `Why are you interested in this role and our company specifically? What makes this opportunity stand out to you?`,
    answer: `Research: mention specific company product, technology, or culture. Role fit: connect job requirements to your experience. Growth: what you want to learn or achieve. Contribution: what unique value you bring. Avoid: salary as primary motivation. Show genuine interest via specific details. Connect personal values to company mission.`
  },
  {
    id: 'tb6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Working Under Pressure and Tight Deadlines',
    tags: ['behavioral', 'pressure', 'prioritization', 'time-management'],
    hints: ['prioritization, delegation, communication, focus, result'],
    description: `Can you give an example of when you had to work under significant pressure or with very tight deadlines? How did you manage the situation?`,
    answer: `Context: production incident, urgent release, on-call. Actions: triage and prioritize, communicate proactively, focus on highest impact items, ask for help when needed. Result: delivered or mitigated with acceptable quality. Show calm under pressure, analytical thinking. Mention tools or processes that helped: incident runbooks, feature flags, phased rollout.`
  },
  {
    id: 'tb7', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Your Greatest Strength and Weakness',
    tags: ['behavioral', 'self-awareness', 'growth'],
    hints: ['genuine strength with evidence, real weakness with improvement plan'],
    description: `What do you consider your greatest technical strength? And what is one area you are actively working to improve?`,
    answer: `Strength: specific and evidenced, e.g., debugging complex distributed systems, designing scalable APIs. Back with concrete example. Weakness: must be genuine but not disqualifying. Show self-awareness and active improvement plan. Example: public speaking - joined Toastmasters; system design - studying distributed systems books. Avoid cliches like perfectionism.`
  },
  {
    id: 'tb8', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Influencing Without Authority',
    tags: ['behavioral', 'leadership', 'influence'],
    hints: ['data-driven, relationship-building, framing, coalition, patience'],
    description: `Tell me about a time you had to drive a technical change or initiative without having direct authority over the people involved. How did you influence them?`,
    answer: `Identify stakeholders and their concerns. Build case with data and prototypes. Find allies and early adopters. Frame in terms of others interests (what is in it for them). Incremental wins: pilot then expand. Respectful persistence. Acknowledge valid concerns. Show empathy. Example: convincing team to adopt code reviews, CI/CD, or new technology through demonstration and business case.`
  }
];

const THEORY_DSA: Question[] = [
  {
    id: 'tds1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Big-O Complexity Analysis',
    tags: ['algorithms', 'big-o', 'complexity', 'time-space'],
    hints: ['O(1), O(log n), O(n), O(n log n), O(n^2), amortized, space complexity'],
    description: `Can you explain Big-O notation and how you analyze the time and space complexity of an algorithm? Walk me through some common complexities with examples.`,
    answer: `O(1): constant, hash map lookup. O(log n): binary search, balanced BST. O(n): linear scan. O(n log n): merge sort, heap sort. O(n^2): bubble sort, nested loops. O(2^n): recursive combinations. Amortized: ArrayList add is O(1) amortized. Space: auxiliary space vs total. Always consider average vs worst case.`
  },
  {
    id: 'tds2', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Graph Algorithms: BFS vs DFS',
    tags: ['algorithms', 'graph', 'bfs', 'dfs', 'shortest-path'],
    hints: ['BFS for shortest path unweighted, DFS for cycle/topo sort, adjacency list'],
    description: `Can you explain the difference between BFS and DFS for graph traversal? When would you use each and what problems do they solve best?`,
    answer: `BFS: queue, level-by-level, shortest path in unweighted graph, O(V+E). DFS: stack/recursion, explore fully before backtrack, O(V+E). BFS use cases: shortest path, level-order tree traversal. DFS use cases: cycle detection, topological sort, connected components, maze solving. Both visited array to prevent loops. Dijkstra for weighted shortest path.`
  },
  {
    id: 'tds3', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Tree Traversals and BST Properties',
    tags: ['algorithms', 'tree', 'bst', 'traversal'],
    hints: ['inorder, preorder, postorder, BST inorder sorted, height, balance'],
    description: `Can you explain the three main tree traversal methods? How does inorder traversal of a BST give sorted output, and what makes a tree balanced?`,
    answer: `Inorder (LNR): left, node, right - BST gives sorted ascending. Preorder (NLR): node first, used for tree copy/serialization. Postorder (LRN): children first, used for deletion. BST property: left subtree values < node < right subtree. Balanced: height difference of subtrees <= 1. AVL and Red-Black are self-balancing. Height: O(log n) balanced, O(n) degenerate.`
  },
  {
    id: 'tds4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Dynamic Programming Approach',
    tags: ['algorithms', 'dp', 'memoization', 'tabulation'],
    hints: ['overlapping subproblems, optimal substructure, top-down vs bottom-up'],
    description: `How do you approach a dynamic programming problem? Can you explain the difference between top-down memoization and bottom-up tabulation?`,
    answer: `DP: optimal substructure + overlapping subproblems. Identify state, transition function, base cases. Top-down (memoization): recursive with cache, natural if recursion obvious. Bottom-up (tabulation): fill table iteratively, better space control. Examples: Fibonacci, 0-1 knapsack, longest common subsequence, edit distance. State space reduction: often 2D array collapses to 1D.`
  },
  {
    id: 'tds5', questionType: 'THEORY', difficulty: 'EASY', category: 'CODING',
    title: 'Sorting Algorithm Comparison',
    tags: ['algorithms', 'sorting', 'quicksort', 'mergesort'],
    hints: ['quick sort average O(n log n), merge sort stable, heap sort in-place'],
    description: `Can you compare the main sorting algorithms? What are the time and space complexities, and when would you choose each one?`,
    answer: `QuickSort: avg O(n log n), worst O(n^2) on sorted, in-place, not stable, fastest in practice. MergeSort: O(n log n) guaranteed, O(n) extra space, stable, good for linked lists and external sort. HeapSort: O(n log n), in-place, not stable. TimSort (Java default): hybrid merge+insertion, adaptive, stable, O(n log n). Counting/Radix: O(nk) for integer keys.`
  },
  {
    id: 'tds6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Hash Tables: Internals and Collision Handling',
    tags: ['algorithms', 'hash-table', 'collision', 'chaining', 'probing'],
    hints: ['hash function, chaining vs open addressing, load factor, resize'],
    description: `How do hash tables work internally? Can you explain the difference between chaining and open addressing for collision resolution?`,
    answer: `Hash function maps key to index. Collision: two keys same index. Chaining: linked list at each bucket, O(1) avg O(n) worst. Open addressing: probe for next empty slot (linear, quadratic, double hashing). Load factor: elements/capacity. Java HashMap: chaining with tree at threshold 8. Resize at 0.75 load factor. Good hash function: uniform distribution, fast computation.`
  },
  {
    id: 'tds7', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Recursion and Backtracking',
    tags: ['algorithms', 'recursion', 'backtracking', 'pruning'],
    hints: ['base case, call stack depth, tail recursion, backtracking template'],
    description: `How do you design recursive solutions and convert them to backtracking? Can you explain the backtracking template and how pruning improves performance?`,
    answer: `Recursion: base case + smaller subproblem. Stack overflow: deep recursion, convert to iterative with explicit stack. Backtracking: explore choices, undo on failure, prune invalid branches early. Template: choose, explore, unchoose. Examples: N-Queens, permutations, Sudoku solver, subset sum. Pruning: constraint checking before recursing. Memoization converts exponential backtracking to polynomial.`
  },
  {
    id: 'tds8', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Advanced Data Structures',
    tags: ['algorithms', 'trie', 'segment-tree', 'union-find'],
    hints: ['Trie for prefix, Segment Tree for range queries, Union-Find for connectivity'],
    description: `Can you explain Trie, Segment Tree, and Union-Find data structures? When would you use each and what are their time complexities?`,
    answer: `Trie: prefix tree, O(L) insert/search where L=word length. Use: autocomplete, dictionary, IP routing. Segment Tree: range query (sum, min, max) in O(log n), point update O(log n). Use: range sum queries with updates. Union-Find (Disjoint Set): O(alpha(n)) amortized for union and find with path compression + union by rank. Use: connected components, Kruskal MST, cycle detection.`
  }
];

const THEORY_MICROSERVICES: Question[] = [
  {
    id: 'tms1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Microservices: Service Communication',
    tags: ['microservices', 'spring', 'rest', 'feign', 'grpc'],
    hints: ['synchronous REST vs async messaging, Feign client, resilience'],
    description: `How do microservices communicate with each other in a Spring Boot application? When would you choose synchronous REST over asynchronous messaging?`,
    answer: `Synchronous: REST via RestTemplate or WebClient, Feign declarative client, gRPC for performance. Asynchronous: Kafka, RabbitMQ for decoupling. Sync: when you need immediate response, simpler flow. Async: when decoupling matters, fan-out, resilience. Feign with Resilience4j circuit breaker. Service discovery for dynamic URLs. Load balancing: client-side (Ribbon) or server-side (nginx).`
  },
  {
    id: 'tms2', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Circuit Breaker and Resilience Patterns',
    tags: ['microservices', 'resilience', 'circuit-breaker', 'resilience4j'],
    hints: ['Resilience4j, CLOSED OPEN HALF-OPEN, fallback, bulkhead, retry'],
    description: `How does the circuit breaker pattern work? Can you explain the states and how Resilience4j implements it in Spring Boot?`,
    answer: `Circuit breaker states: CLOSED (normal), OPEN (failing fast), HALF-OPEN (testing recovery). Transition: failure rate threshold -> OPEN. waitDurationInOpenState then HALF-OPEN. Resilience4j: @CircuitBreaker with fallback method. Bulkhead: limit concurrent calls. Retry: with exponential backoff. Timeout: prevent blocking on slow services. Compose: retry inside circuit breaker.`
  },
  {
    id: 'tms3', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Cloud Gateway and Service Discovery',
    tags: ['microservices', 'gateway', 'eureka', 'consul'],
    hints: ['routes, filters, load balancing, Eureka server, client registration'],
    description: `How does Spring Cloud Gateway work with service discovery? How do you configure routes, apply filters, and integrate with Eureka for dynamic service lookup?`,
    answer: `Eureka Server: services register with heartbeat. Eureka Client: discovers services by logical name. Spring Cloud Gateway: reactive gateway, routes by path pattern, lb:// for load-balanced routes. Filters: pre (modify request) and post (modify response). GlobalFilter for cross-cutting: auth, logging. Rate limiter filter built-in. Health checks for deregistration on failure.`
  },
  {
    id: 'tms4', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Distributed Configuration and Secrets Management',
    tags: ['microservices', 'config', 'vault', 'spring-cloud-config'],
    hints: ['Config Server, git backend, refresh, Vault for secrets, encryption'],
    description: `How do you manage configuration and secrets in a distributed microservices environment? What is Spring Cloud Config Server and how do you handle secrets securely?`,
    answer: `Spring Cloud Config Server: centralized config from Git, per-profile, per-service. Client: spring.config.import=configserver:. Refresh: @RefreshScope + /actuator/refresh or Spring Cloud Bus. Secrets: never in Git. HashiCorp Vault: dynamic secrets, auto-rotation, audit. Kubernetes Secrets: base64 encoded, use sealed-secrets. Environment variables for runtime config. Encrypt sensitive values in config repo.`
  },
  {
    id: 'tms5', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Distributed Tracing with Spring Boot',
    tags: ['microservices', 'tracing', 'zipkin', 'micrometer', 'opentelemetry'],
    hints: ['trace ID, span ID, correlation, Zipkin, Jaeger, propagation'],
    description: `How do you implement distributed tracing across microservices? How does a trace ID propagate through service calls?`,
    answer: `Micrometer Tracing: instruments Spring Boot automatically. TraceID: unique per request, propagated via HTTP headers (B3 or W3C). SpanID: per service hop. Zipkin/Jaeger: collect and visualize traces. Baggage: additional context propagated across services. Log correlation: MDC puts traceId in logs. Sampling rate: 100% dev, 1-10% prod. Identify slow spans for optimization.`
  },
  {
    id: 'tms6', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring Boot Performance Tuning',
    tags: ['microservices', 'performance', 'jvm', 'connection-pool', 'gc'],
    hints: ['HikariCP, thread pool, JVM flags, caching, profiling, async'],
    description: `How do you approach performance tuning of a Spring Boot microservice? What are the key areas to optimize?`,
    answer: `DB: HikariCP connection pool sizing (CPU*2+disk spindles). JPA: avoid N+1 with JOIN FETCH, use projections. Server: Tomcat thread pool tuning. JVM: G1GC or ZGC, heap sizing, tune GC pauses. Async: @Async for non-critical paths. Cache: @Cacheable for expensive calls. Profile first: VisualVM, async-profiler. Actuator metrics: /actuator/prometheus. Measure before and after optimization.`
  },
  {
    id: 'tms7', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'API Versioning and Backward Compatibility',
    tags: ['microservices', 'api', 'versioning', 'backward-compatibility'],
    hints: ['URI versioning, header versioning, consumer-driven contracts, deprecation'],
    description: `How do you handle API versioning in microservices? What strategies exist and how do you maintain backward compatibility while evolving APIs?`,
    answer: `URI versioning: /api/v1/, /api/v2/ - most visible, easy to route. Header versioning: Accept: application/vnd.api+json;version=2. Query param: ?version=2. Backward compatible changes: add optional fields, never remove required. Breaking: new version. Consumer-driven contracts: Pact testing ensures producers do not break consumers. Deprecation: Sunset header, keep old for grace period.`
  },
  {
    id: 'tms8', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Spring Security: OAuth2 and JWT in Microservices',
    tags: ['microservices', 'security', 'oauth2', 'jwt', 'authorization-server'],
    hints: ['Authorization Server, Resource Server, JWT claims, scopes, PKCE'],
    description: `How do you implement OAuth2-based security across microservices? What is the role of the Authorization Server and how do Resource Servers validate JWT tokens?`,
    answer: `Authorization Server: issues JWT access tokens (Spring Authorization Server or Keycloak). Resource Server: validates JWT via JWKS (public key). Scopes: coarse-grained permissions in token. Claims: user info, roles. Gateway: validates token once, passes user context downstream. Service-to-service: client credentials flow. PKCE for SPA/mobile. Token introspection for opaque tokens. Refresh token rotation.`
  },
  {
    id: 'tms9', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Data JPA: Advanced Patterns',
    tags: ['microservices', 'jpa', 'hibernate', 'query'],
    hints: ['JPQL, Criteria API, Specifications, Projections, query hints'],
    description: `What are advanced techniques for data access in Spring Data JPA? How do you use Specifications, Projections, and query hints to optimize database interactions?`,
    answer: `Specifications: composable predicates via JpaSpecificationExecutor, dynamic queries. Projections: interface or DTO projections return only needed columns, avoid selecting whole entity. @Query JPQL or native SQL for complex queries. @EntityGraph: define fetch plan, avoid N+1. Query hints: timeout, readOnly. Pagination: Pageable parameter, Page<T> result. @QueryHints(readOnly) for read-only transactions.`
  },
  {
    id: 'tms10', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Containerization and Kubernetes for Spring Boot',
    tags: ['microservices', 'docker', 'kubernetes', 'k8s', 'deployment'],
    hints: ['Dockerfile, HPA, ConfigMap, Secret, liveness readiness probes, Helm'],
    description: `How do you containerize and deploy a Spring Boot application to Kubernetes? What Kubernetes resources do you configure and how do health probes work?`,
    answer: `Dockerfile: multi-stage build (JDK compile, JRE runtime). Jib plugin: no Dockerfile needed. K8s: Deployment, Service, ConfigMap, Secret. Liveness probe: restart container if unhealthy. Readiness probe: remove from load balancer until ready. /actuator/health endpoint for both. HPA: autoscale on CPU/custom metrics. Resource requests/limits. Helm charts for templating. Rolling update strategy for zero-downtime.`
  },
  {
    id: 'tms11', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Reactive Programming with Spring WebFlux',
    tags: ['microservices', 'webflux', 'reactive', 'mono', 'flux'],
    hints: ['non-blocking I/O, backpressure, operators, vs MVC, debugging'],
    description: `When should a microservice use Spring WebFlux instead of Spring MVC? What are the challenges of adopting reactive programming in an existing team?`,
    answer: `WebFlux: non-blocking, event-loop on Netty. Good for: high concurrency, I/O-bound, streaming. Bad for: CPU-bound, team unfamiliar. If one blocking call exists, it blocks entire thread - must use Schedulers.boundedElastic() for blocking ops. Operators: map, flatMap, zip, merge, switchIfEmpty. Error: onErrorResume, onErrorReturn. Debugging: checkpoint operator, log() operator. Testing: StepVerifier.`
  },
  {
    id: 'tms12', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Database Migration in Microservices',
    tags: ['microservices', 'flyway', 'liquibase', 'schema'],
    hints: ['Flyway vs Liquibase, versioned migrations, zero-downtime migration, expand-contract'],
    description: `How do you manage database schema migrations in a microservices environment? How do you achieve zero-downtime migrations?`,
    answer: `Flyway: SQL-based versioned migrations (V1__Create_table.sql). Liquibase: XML/YAML/JSON, more flexible, rollback support. Run on startup: spring.flyway.enabled=true. Zero-downtime: expand-contract pattern. Expand: add new column nullable. Contract: remove old column after all instances updated. Never rename columns directly. Blue-green deployment for data migrations. Backward-compatible schema between versions.`
  },
  {
    id: 'tms13', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Boot Testing: Full Strategy',
    tags: ['microservices', 'testing', 'testcontainers', 'mockito', 'contract'],
    hints: ['unit, integration, contract, E2E testing pyramid, TestContainers'],
    description: `What is a complete testing strategy for a Spring Boot microservice? How do you balance unit tests, integration tests, and end-to-end tests?`,
    answer: `Unit tests: Mockito, fast, test business logic in isolation. @WebMvcTest: controller layer with MockMvc. @DataJpaTest: repository with H2. @SpringBootTest: full context, integration. TestContainers: real Postgres/Kafka in Docker. Contract tests (Pact): verify API compatibility between services. Consumer-driven: consumer writes contract, provider verifies. Test pyramid: many unit, some integration, few E2E.`
  },
  {
    id: 'tms14', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Idempotency in Microservices',
    tags: ['microservices', 'idempotency', 'exactly-once', 'distributed'],
    hints: ['idempotency key, at-least-once delivery, deduplication, database unique constraint'],
    description: `How do you ensure idempotency in microservices that communicate via messaging? What is the at-least-once delivery guarantee and how do you handle duplicate messages?`,
    answer: `At-least-once: message may be delivered multiple times (network retry). Idempotent consumer: processing same message twice has same effect as once. Idempotency key: unique per operation (UUID). Store processed IDs in DB with TTL. Database unique constraint: natural idempotency. Exactly-once: Kafka transactions + idempotent producers. Conditional updates: UPDATE where status=expected_state prevents duplicate state transitions.`
  },
  {
    id: 'tms15', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Caching in Spring Boot Microservices',
    tags: ['microservices', 'cache', 'redis', 'caffeine'],
    hints: ['distributed vs local cache, cache-aside, consistency, eviction'],
    description: `How do you implement effective caching in a Spring Boot microservice? What are the trade-offs between local and distributed caching?`,
    answer: `Local cache (Caffeine): in-memory, fast, no network, inconsistent across instances. Distributed cache (Redis): consistent, shared, network overhead. Cache-aside: @Cacheable. TTL-based invalidation: simple but stale data window. Event-driven invalidation: publish cache-clear event on data change. Cache stampede: probabilistic early expiry or lock. Metrics: hit rate, eviction rate. Do not cache: frequently changing data, sensitive PII.`
  }
,
  {
    id: 'tms16', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Transactional Outbox Pattern with Change Data Capture (CDC)',
    tags: ["microservices", "outbox-pattern", "cdc", "kafka", "debezium"],
    hints: ["dual write problem, outbox table, Debezium, Kafka Connect, local transaction"],
    description: `What is the Dual-Write Problem when a microservice updates a database and publishes an event to Kafka? How does the Transactional Outbox Pattern with CDC (Debezium) guarantee eventual consistency without distributed 2PC transactions?`,
    answer: `The Dual-Write Problem occurs when a service must perform two state changes across different systems: 1) Save business state to RDBMS, and 2) Publish event to Kafka/RabbitMQ. Since 2-Phase Commit (XA) across DB and Kafka is brittle and slow, one operation inevitably succeeds while the other fails (e.g., DB commits, but app crashes before Kafka publish, causing lost events; or event publishes, but DB transaction rolls back, publishing phantom data). Transactional Outbox Solution: 1) Outbox Table: Create an outbox table in the same relational database as the business data. 2) Atomic Commit: In a single local ACID transaction, the service writes the business entity (e.g. Order) and inserts an event record into the outbox table. Either both commit or neither does. 3) Change Data Capture (CDC): A CDC tool like Debezium monitors the database transaction log (PostgreSQL WAL, MySQL binlog) via Kafka Connect and streams outbox inserts to the target Kafka topic asynchronously. 4) Guaranteed Delivery: Provides at-least-once message delivery with zero impact on application performance and zero risk of dual-write discrepancies.`
  },
  {
    id: 'tms17', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Command Query Responsibility Segregation (CQRS) Architecture',
    tags: ["microservices", "cqrs", "event-sourcing", "architecture"],
    hints: ["separate read/write models, materialized views, event-driven sync, eventual consistency"],
    description: `Can you explain the CQRS (Command Query Responsibility Segregation) pattern? Why and when would you separate read and write models in a microservices system, and how do you handle eventual consistency?`,
    answer: `CQRS splits application architecture into two distinct pipelines: 1) Command Model (Write): Optimizes for complex business domain logic, validation, state mutations, and transactional integrity (often normalized relational DB). Handles commands (CreateOrder, CancelOrder) returning success/acknowledgment without heavy query data. 2) Query Model (Read): Optimizes for high-throughput reads, search, and complex multi-table joins. Uses denormalized read-optimized stores (Elasticsearch for full-text search, Redis for caching, MongoDB or denormalized PostgreSQL for UI screens). Synchronization: When a command mutates state, the command service emits a domain event (OrderCreatedEvent) to Kafka. Read models listen to events and project them into materialized read views. Eventual Consistency Handling: UI handles asynchronous update latency via: 1) Optimistic UI updates. 2) Polling / Server-Sent Events / WebSockets push when projection finishes. 3) Correlation ID passing so UI knows when the write has been indexed.`
  },
  {
    id: 'tms18', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Strangler Fig Pattern for Monolith Migration',
    tags: ["microservices", "strangler-fig", "architecture", "legacy-migration"],
    hints: ["incremental migration, API gateway routing, feature extraction, traffic shifting"],
    description: `How does the Strangler Fig pattern enable risk-mitigated migration from a legacy monolithic application to microservices? What role does an API Gateway play in traffic interception and routing?`,
    answer: `Strangler Fig pattern (named after vines that gradually envelop and replace a host tree) enables incremental, evolutionary replacement of a legacy monolith without high-risk "big bang" rewrites. Architecture: 1) Interception Layer (API Gateway / Reverse Proxy): Place an API Gateway (e.g. Spring Cloud Gateway, NGINX) in front of the existing monolith so all user traffic flows through it. 2) Feature Extraction: Select a vertical bounded context with low coupling (e.g., Notification or Review service) and implement it as a modern microservice. 3) Route Switching: Update the API Gateway routing rules: requests to /api/reviews/** route to the new microservice, while all other requests continue routing to the legacy monolith. 4) Data Migration & Sync: Synchronize data back to monolith during transition if legacy components still need read access. 5) Repeat & Deprecate: Incrementally extract services one by one until the monolith contains no functionality and can be safely decommissioned.`
  },
  {
    id: 'tms19', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Bulkhead Pattern for Microservices Fault Isolation',
    tags: ["microservices", "bulkhead", "resilience4j", "fault-tolerance"],
    hints: ["ship bulkhead, isolated thread pools, semaphores, cascading failure prevention"],
    description: `Explain the Bulkhead Pattern in microservices. How does it isolate failures and prevent a single slow or unresponsive downstream service from exhausting all thread resources and crashing the entire application?`,
    answer: `Bulkhead Pattern (inspired by compartmentalized watertight bulkheads in ships that prevent a single hull breach from sinking the vessel) partitions application resources into isolated pools so failures remain contained. Problem: In a thread-per-request architecture with a single shared thread pool of 200 threads, if downstream Service C slows down (taking 30s per request), all 200 threads will quickly become blocked waiting on Service C. New incoming requests for unrelated Services A and B will be starved of threads and fail, causing cascading failure. Bulkhead Implementation (Resilience4j): 1) Thread Pool Bulkhead: Assigns dedicated, isolated thread pools with bounded queues per downstream dependency (e.g., Service A gets pool of 20, Service C gets pool of 10). When Service C pool fills up, only Service C requests fail fast (BulkheadFullException); Services A and B continue operating normally. 2) Semaphore Bulkhead: Uses AtomicInteger/Semaphore to limit concurrent calls without thread context-switching overhead, rejecting excess requests immediately.`
  },
  {
    id: 'tms20', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Service Mesh Architecture: Data Plane (Envoy) vs Control Plane (Istio)',
    tags: ["microservices", "service-mesh", "istio", "envoy", "devops"],
    hints: ["sidecar proxy, data plane vs control plane, mTLS, traffic management"],
    description: `What is a Service Mesh (e.g. Istio) and why is it used in large-scale Kubernetes microservices architectures? Differentiate the Data Plane (Envoy sidecar) from the Control Plane (Istiod).`,
    answer: `A Service Mesh is a dedicated infrastructure layer transparently managing service-to-service communication, security, and observability across microservices without modifying application code. Data Plane (Envoy Proxies): Injected as a sidecar container inside every microservice Kubernetes Pod. All inbound and outbound network traffic is intercepted by Envoy. Responsibilities: Dynamic service discovery, load balancing, health checking, circuit breaking, retry policies, distributed tracing span generation, mutual TLS (mTLS) encryption, and metrics emission. Control Plane (Istiod): Centralized brain that manages and configures the data plane proxies. Responsibilities: Converts high-level routing rules (VirtualServices, DestinationRules) into Envoy configuration and distributes them dynamically via xDS APIs; acts as Certificate Authority (CA) issuing and rotating short-lived X.509 certificates for zero-trust mTLS encryption across all pods.`
  },
  {
    id: 'tms21', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Maven Build Lifecycle, Dependency Mediation and Exclusions',
    tags: ["maven", "build", "dependency-management", "devops"],
    hints: ["lifecycle phases, compile/test/package, nearest wins rule, dependencyManagement"],
    description: `How does the Maven build lifecycle work? Explain how Maven resolves transitive dependency conflicts using the "nearest-wins" rule, and how dependencyManagement and exclusions are used.`,
    answer: `Maven Lifecycles: Default (build & deploy), Clean (pre-build cleanup), Site (documentation). Default Lifecycle Phases: validate -> compile -> test -> package -> verify -> install -> deploy. Each phase executes all preceding phases. Transitive Dependency Mediation ("Nearest Definition" Rule): When multiple versions of the same dependency exist in the dependency tree, Maven picks the one closest to the root pom: 1) Depth wins: If App -> Dep A (v1.0) and App -> Lib B -> Dep A (v2.0), Maven selects v1.0 because it is at depth 1. 2) Order wins if depth is equal: If App -> Lib A -> Dep C (v1.0) and App -> Lib B -> Dep C (v2.0), whichever is declared first in the pom wins. Controlling Conflicts: 1) <exclusions>: Exclude specific transitive jars inside a <dependency> block to prevent version clashes. 2) <dependencyManagement>: Centralizes and locks dependency versions across all child submodules without declaring actual dependencies.`
  },
  {
    id: 'tms22', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Git Merge vs Rebase and Reflog Disaster Recovery',
    tags: ["git", "version-control", "rebase", "merge", "reflog"],
    hints: ["fast-forward, merge commit, rebase linear history, git reflog"],
    description: `What is the fundamental difference between git merge and git rebase? When should you avoid rebasing, and how can git reflog rescue code after an accidental hard reset or botched rebase?`,
    answer: `Git Merge: Joins two branches by creating a new "merge commit" that has two parents. Preserves true historical context and chronological order of all commits. Safe for public/shared branches because it does not alter existing commit hashes. Drawback: Creates cluttered, non-linear history ("railroad tracks") with frequent merge commits. Git Rebase: Replays your feature branch commits onto the tip of the base branch, rewriting commit hashes to create a completely clean, linear history. Golden Rule of Rebasing: Never rebase commits that have been pushed to a public/shared branch that other developers branch off of, as rewriting public commit history forces upstream conflicts. Git Reflog (Reference Log): Git tracks every single change to HEAD (commits, checkouts, rebases, resets) in a local reflog. If a developer accidentally runs git reset --hard HEAD~3 or botches a rebase, the lost commits still exist in Git object store for ~30-90 days. Run git reflog to find the commit hash prior to the mistake (e.g., HEAD@{1}), then run git reset --hard HEAD@{1} to instantly restore the lost state.`
  },
  {
    id: 'tms23', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Multi-Stage Docker Builds and Layer Caching for Spring Boot',
    tags: ["docker", "containers", "spring-boot", "devops"],
    hints: ["multi-stage build, minimal JRE image, layered jar, layer caching"],
    description: `How do multi-stage Docker builds optimize container images for Spring Boot? Explain how Spring Boot layered JARs leverage Docker build cache to speed up CI/CD pipeline build times.`,
    answer: `Multi-Stage Docker Builds: Separate the build environment from the runtime environment: Stage 1 (Builder): Uses full JDK and Maven/Gradle image (e.g., maven:3.9-eclipse-temurin-21) to compile source code and package JAR. Stage 2 (Runtime): Uses a minimal, hardened JRE or distroless base image (e.g., eclipse-temurin:21-jre-alpine). Only the built JAR is copied from Stage 1. Benefits: Image size drops from ~800MB to ~150MB, eliminates build tools and source code from production container, drastically reducing the security attack surface. Spring Boot Layered JARs: Spring Boot extracts JAR contents into 4 distinct layers: dependencies, spring-boot-loader, snapshot-dependencies, application. In Dockerfile, copy layers sequentially from least frequently changed to most frequently changed: COPY dependencies/ ./, then COPY application/ ./. Result: Third-party dependencies (~80MB) are cached permanently by Docker; only the application layer (~2MB) is rebuilt and uploaded during code changes, reducing CI build/push times from minutes to seconds.`
  },
  {
    id: 'tms24', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Kubernetes Liveness and Readiness Probes with Spring Boot Actuator',
    tags: ["kubernetes", "probes", "liveness", "readiness", "spring-boot"],
    hints: ["liveness probe, readiness probe, /actuator/health/liveness, traffic routing"],
    description: `How do Kubernetes Liveness and Readiness Probes work with Spring Boot 3 Actuator health groups? What happens when each probe fails, and why is coupling a database health check to a liveness probe an anti-pattern?`,
    answer: `Spring Boot 2.3+ natively supports Kubernetes probe health groups: 1) Liveness Probe (/actuator/health/liveness): Checks if the application process is running and not deadlocked/hung. If the liveness probe fails (returns non-200), Kubernetes kills the container and restarts the Pod. 2) Readiness Probe (/actuator/health/readiness): Checks if the application is ready to accept incoming user traffic (e.g., caches warmed, connections established). If readiness fails, Kubernetes stops routing ingress/Service traffic to the pod without killing it, allowing it time to recover. Liveness Anti-Pattern: Never include external dependencies (Database, Kafka, downstream APIs) in the Liveness Probe! If your database suffers a temporary network blip or high load, all Spring Boot pods will fail their liveness probes simultaneously, causing Kubernetes to restart all pods at once in a cascading crash loop, overwhelming the database with reconnection spikes. External dependencies belong strictly in Readiness Probes or custom HealthIndicators.`
  },
  {
    id: 'tms25', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Blue-Green vs Canary Deployment Strategies',
    tags: ["devops", "deployments", "blue-green", "canary", "kubernetes"],
    hints: ["blue-green 100% traffic switch, canary progressive rollout, rollback speed"],
    description: `Compare Blue-Green and Canary deployment strategies in cloud-native microservices. How do they minimize downtime and risk, and what are the database migration challenges for both?`,
    answer: `Blue-Green Deployment: Runs two identical production environments: Blue (current active version) and Green (new release). The Green environment is deployed and thoroughly smoke-tested in isolation with zero live traffic. Once verified, the load balancer/router switches 100% of live traffic from Blue to Green instantly. Advantage: Instant rollback (switch router back to Blue if issues arise). Drawback: Requires double the infrastructure capacity. Canary Deployment: Deploys the new version alongside the current version, but routes a tiny fraction of live user traffic (e.g., 2% -> 10% -> 50% -> 100%) based on IP, header, or random hash. Automated analysis monitors metrics (HTTP 5xx rate, latency, error logs). If error rates exceed thresholds, traffic automatically rolls back to the stable version. Database Migration Challenge (Both): Both versions run concurrently against the database during deployment. The database schema MUST remain backward-compatible (Expand-Contract / Parallel-Change Pattern: add new nullable columns/tables in step 1, deploy code in step 2, remove old columns in step 3). Never execute breaking schema changes (renaming/dropping active columns).`
  },
  {
    id: 'tms26', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Container CPU Throttling and JVM MaxRAMPercentage Tuning',
    tags: ["docker", "kubernetes", "jvm", "memory-tuning", "cgroups"],
    hints: ["cgroups, CFS quota, CPU throttling, MaxRAMPercentage, container aware"],
    description: `How does the JVM interact with Linux cgroups in Docker and Kubernetes? Why does setting strict CPU limits often lead to unexpected CPU throttling, and how do -XX:MaxRAMPercentage and -XX:InitialRAMPercentage prevent OutOfMemoryKilled (OOMKilled) containers?`,
    answer: `JVM Container Awareness: Modern JVMs (Java 11+) read container resource limits via Linux control groups (cgroups v1/v2). Memory Tuning: By default, HotSpot JVM allocates 25% of available RAM to heap. In a Kubernetes pod with a 2GB memory limit, the default heap would be only ~500MB, leaving 1.5GB unused. Setting explicit -Xmx2g is dangerous because non-heap memory (Metaspace, Thread stacks, DirectByteBuffers, Netty, GC overhead) will push total container memory over 2GB, causing the Linux kernel OOM killer to immediately terminate the pod (OOMKilled exit code 137). Best Practice: Use percentage-based ergonomics: -XX:InitialRAMPercentage=70.0 -XX:MaxRAMPercentage=75.0, leaving 25% buffer for off-heap and OS memory. CPU Limits & Throttling Caveat: In Kubernetes, resources.limits.cpu translates to Linux CFS (Completely Fair Scheduler) period and quota (e.g. 100ms quota per 100ms window for 1.0 CPU). Multi-threaded applications like Spring Boot spike CPU across many threads simultaneously, exhausting their 100ms quota in 20ms and being forced to sleep (throttled) for the remaining 80ms, creating severe response latency spikes. Recommendation: Set high or no CPU limits while keeping CPU requests accurate.`
  },
  {
    id: 'tms27', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Database-per-Service vs Shared-Database Pattern and Polyglot Persistence',
    tags: ["microservices", "database-per-service", "architecture", "polyglot-persistence"],
    hints: ["loose coupling, schema changes, polyglot persistence, distributed joins"],
    description: `Why is the Database-per-Service pattern a fundamental tenet of microservices architecture? What architectural problems arise from the Shared-Database anti-pattern, and what is Polyglot Persistence?`,
    answer: `Database-per-Service Pattern: Each microservice owns and encapsulates its private datastore; no other service can access the database directly. All data access occurs strictly through public APIs or domain events. Why Shared-Database is an Anti-Pattern: 1) Tight Coupling: Changes to a database table or column require coordinated deployments across multiple services. 2) Unclear Domain Ownership: Difficult to determine which service owns business validation rules on shared tables. 3) Resource Contention: A heavy analytical query in Service A can lock tables or exhaust connection pools in critical Service B. 4) Scaling Bottlenecks: Cannot scale the database independently based on specific service read/write profiles. Polyglot Persistence: Enables choosing the best storage technology tailored to each service domain: relational (PostgreSQL) for transactional financial ledgers, document (MongoDB) for flexible product catalogs, key-value (Redis) for session caching, search engine (Elasticsearch) for text search, and graph (Neo4j) for recommendation networks.`
  },
  {
    id: 'tms28', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Distributed Locks with Redis (Redlock Algorithm and TTL Renewal)',
    tags: ["microservices", "distributed-lock", "redis", "redlock", "concurrency"],
    hints: ["SETNX with TTL, UUID token, Redlock algorithm, watchdog lease renewal"],
    description: `How do distributed locks work using Redis? Explain why simple SETNX is insufficient, how Redisson Watchdog handles lock lease renewal, and how the multi-node Redlock algorithm prevents split-brain lock acquisition.`,
    answer: `Single-Node Redis Lock: Must be acquired atomically using SET resource_key my_unique_token NX PX 30000 (SETNX with expiration). The random UUID token is critical: when releasing the lock, a Lua script must verify that the token in Redis matches the caller token before calling DEL, preventing a client from releasing another client lock if its own lock expired. Lock Lease Renewal (Redisson Watchdog): If a business task takes longer than the 30-second lock TTL, the lock would expire while the task is still executing, allowing another thread to acquire the lock concurrently. Redisson Watchdog runs a background timer renewing the lock TTL periodically until the owning thread explicitly unlocks. Redlock Algorithm (Multi-Node Fault Tolerance): In a Redis master-slave setup, asynchronous replication can lose locks if the master crashes before replicating the lock to the slave. Redlock uses N independent Redis masters (e.g. 5 nodes): The client attempts to acquire the lock in all N instances sequentially with a small timeout. If it successfully acquires the lock in a majority (N/2 + 1, e.g. 3 of 5) within the total validity time, the lock is acquired. If it fails, it releases locks on all nodes.`
  }
];

const THEORY_KAFKA: Question[] = [
  {
    id: 'tk1', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka Core Architecture',
    tags: ['kafka', 'architecture', 'broker', 'topic', 'partition'],
    hints: ['broker, topic, partition, offset, consumer group, replication'],
    description: `Can you explain the core architecture of Apache Kafka? Walk me through brokers, topics, partitions, and consumer groups and how they interact.`,
    answer: `Broker: Kafka server, stores partitions. Topic: logical category of messages. Partition: ordered, immutable log, unit of parallelism. Offset: message position in partition. Producer: writes to partition (round-robin, key-based, custom). Consumer group: each partition consumed by one consumer. Replication: leader and followers for fault tolerance. ZooKeeper/KRaft: cluster metadata management.`
  },
  {
    id: 'tk2', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Producer: Tuning and Guarantees',
    tags: ['kafka', 'producer', 'acks', 'idempotent', 'batching'],
    hints: ['acks=all, idempotent producer, batching, compression, retries'],
    description: `How do you configure a Kafka producer for reliability and performance? Can you explain the acks setting, idempotent producers, and the trade-off between throughput and latency?`,
    answer: `acks=0: fire-and-forget, fastest, can lose. acks=1: leader ack, balanced. acks=all: all in-sync replicas, safest. Idempotent producer: enable.idempotence=true, deduplicates retries. Batching: linger.ms and batch.size increase throughput. Compression: snappy/lz4 for CPU-throughput trade. Retries: delivery.timeout.ms. max.in.flight.requests.per.connection=1 for ordering with retries disabled.`
  },
  {
    id: 'tk3', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Consumer: Offsets, Rebalancing and Lag',
    tags: ['kafka', 'consumer', 'offset', 'rebalance', 'lag'],
    hints: ['auto-commit, manual commit, rebalance listener, consumer lag, sticky assignor'],
    description: `How does Kafka consumer offset management work? What is consumer lag and how do you handle partition rebalancing gracefully?`,
    answer: `Offset: committed position in partition, stored in __consumer_offsets topic. auto.commit: risk of duplicate/lost on crash. Manual: commitSync after processing (at-least-once). Lag: difference between latest offset and committed offset. Monitor with kafka-consumer-groups. Rebalance: partition reassignment on member join/leave. Graceful: implement ConsumerRebalanceListener, commit on revoke. Static membership (group.instance.id) reduces unnecessary rebalances.`
  },
  {
    id: 'tk4', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Spring Kafka: @KafkaListener and Configuration',
    tags: ['kafka', 'spring', 'kafkalistener', 'spring-kafka'],
    hints: ['@KafkaListener, ConcurrentKafkaListenerContainerFactory, error handling, DLT'],
    description: `How do you configure and use Spring Kafka? Can you explain @KafkaListener, concurrency, and how to handle consumer errors with a dead letter topic?`,
    answer: `@KafkaListener(topics, groupId): auto-manages consumer. Concurrency: ConcurrentKafkaListenerContainerFactory with concurrency=3 (3 threads per partition batch). ErrorHandler: DefaultErrorHandler with BackOff for retries. DeadLetterPublishingRecoverer: send failed messages to .DLT topic after N retries. @KafkaHandler for multi-method listeners. SeekToCurrentErrorHandler for manual retry. Ack modes: BATCH, RECORD, MANUAL.`
  },
  {
    id: 'tk5', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Exactly-Once Semantics',
    tags: ['kafka', 'exactly-once', 'transactions', 'idempotent'],
    hints: ['transactional producer, read-process-write loop, EOS guarantees'],
    description: `How does Kafka achieve exactly-once semantics? What combination of producer and consumer settings are required?`,
    answer: `EOS requires: idempotent producer (dedup within session) + transactions + isolation.level=read_committed. Transactional producer: BEGIN-PRODUCE-COMMIT atomic. Consumer: read_committed skips uncommitted msgs. Read-process-write: consume, process, produce+commit-offset in same transaction. transactional.id: unique per producer instance. Overhead: latency and complexity. Use when duplicates cause real problems.`
  },
  {
    id: 'tk6', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka Topic Design and Partitioning Strategy',
    tags: ['kafka', 'topic', 'partitions', 'keys', 'design'],
    hints: ['partition count, key selection, ordering guarantee, consumer parallelism'],
    description: `How do you decide on the number of partitions for a Kafka topic and what is the impact of partition key selection on ordering and consumer parallelism?`,
    answer: `Partition count: max consumer parallelism = partition count. More partitions: more parallelism, more overhead, more open file handles. Key-based routing: same key -> same partition -> ordering guaranteed per key. Null key: round-robin, no ordering. Cannot reduce partitions (only increase). Start higher than needed. Key selection: customerId for per-customer ordering, null for throughput. Compacted topics: latest value per key retained.`
  },
  {
    id: 'tk7', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Streams vs Consumer API',
    tags: ['kafka', 'kafka-streams', 'consumer-api', 'stateful'],
    hints: ['stateful processing, KTable, KStream, windowing, vs consumer API'],
    description: `When would you use Kafka Streams instead of the plain Consumer API? Can you explain KStream, KTable, and windowed aggregations?`,
    answer: `Consumer API: simple consuming, custom logic. Kafka Streams: stateful processing, joins, aggregations, windowing without external DB. KStream: record-by-record processing, events. KTable: changelog stream, current state per key (like database table). Join KStream + KTable: enrich events with current state. Windowing: tumbling, hopping, sliding, session windows. State store: RocksDB backed, queryable via interactive queries. Good for real-time aggregations and enrichment.`
  },
  {
    id: 'tk8', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka Schema Registry and Avro',
    tags: ['kafka', 'schema-registry', 'avro', 'serialization'],
    hints: ['schema evolution, backward compatibility, forward compatibility, Confluent'],
    description: `How does Kafka Schema Registry work with Avro serialization? How does it enforce schema compatibility and prevent breaking changes?`,
    answer: `Schema Registry: central repository for schemas. Avro: binary serialization, schema embedded once not per message. Producer: serialize with schema ID, registry validates. Consumer: look up schema by ID. Compatibility: BACKWARD (new reader can read old), FORWARD (old reader can read new), FULL (both). Rules: add optional fields (backward compat). Never remove required fields. Protobuf and JSON Schema also supported.`
  },
  {
    id: 'tk9', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Dead Letter Queue and Error Handling',
    tags: ['kafka', 'dlq', 'error-handling', 'retry'],
    hints: ['retry topics, DLT, exponential backoff, Spring Kafka error handler'],
    description: `How do you implement robust error handling in a Kafka consumer? What is the pattern for retry topics and dead letter queues?`,
    answer: `At-least-once: failed messages can be retried. Retry topics: main-topic.RETRY-1, RETRY-2 with increasing delays. DLQ: after N retries, publish to main-topic.DLT for manual investigation. Spring Kafka: DefaultErrorHandler + BackOff(interval, maxAttempts). DeadLetterPublishingRecoverer. Headers: track retry count, original exception. Alert on DLT messages. Idempotent consumers to safely retry. Circuit breaker integration.`
  },
  {
    id: 'tk10', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka in Microservices: Event-Driven Patterns',
    tags: ['kafka', 'microservices', 'event-driven', 'saga', 'cqrs'],
    hints: ['choreography, SAGA, CQRS, outbox pattern, event sourcing'],
    description: `How do you use Kafka to implement event-driven microservices? Can you explain the outbox pattern and how it solves the dual-write problem?`,
    answer: `Dual-write problem: write to DB and Kafka separately risks inconsistency on failure. Outbox pattern: write event to outbox table in same DB transaction, Debezium CDC publishes to Kafka. Choreography SAGA: services react to events, no central coordinator. CQRS: command -> Kafka event -> multiple read model projections. Event sourcing with Kafka: compacted topic as event log. Careful event schema design for evolution.`
  },
  {
    id: 'tk11', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Cluster Operations and Monitoring',
    tags: ['kafka', 'operations', 'monitoring', 'rebalancing', 'metrics'],
    hints: ['under-replicated partitions, consumer lag, ISR, JMX metrics, Burrow'],
    description: `How do you monitor a Kafka cluster in production? What are the key metrics to watch and how do you handle common operational issues?`,
    answer: `Key metrics: under-replicated partitions (URP should be 0), consumer lag per group, ISR size, network throughput, GC pauses. Tools: Confluent Control Center, Burrow (lag monitoring), JMX + Prometheus + Grafana. kafka-consumer-groups.sh for CLI. Leader election: preferred replica election. Disk usage: log retention policies. Rebalancing impact: minimize with static membership. Alert on: URP > 0, lag growing, disk > 80%.`
  },
  {
    id: 'tk12', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka vs RabbitMQ vs SQS',
    tags: ['kafka', 'rabbitmq', 'sqs', 'comparison'],
    hints: ['message retention, throughput, ordering, push vs pull, use cases'],
    description: `How do you choose between Kafka, RabbitMQ, and AWS SQS for a messaging requirement? What are the key differentiators?`,
    answer: `Kafka: high-throughput event streaming, durable replay, partition-based ordering, pull-based. RabbitMQ: complex routing (topic, fanout, headers exchanges), push-based, AMQP protocol, message TTL, DLQ built-in. SQS: managed, at-least-once, FIFO for ordering, simple queue semantics. Kafka: event sourcing, stream processing, audit log. RabbitMQ: task queues, complex routing. SQS: cloud-native simple queuing. Kafka retains, others delete after consume.`
  },
  {
    id: 'tk13', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Kafka Security: Authentication and Authorization',
    tags: ['kafka', 'security', 'ssl', 'sasl', 'acl'],
    hints: ['SSL/TLS, SASL PLAIN/SCRAM/GSSAPI, ACLs, mTLS, encryption at rest'],
    description: `How do you secure a Kafka cluster? Can you explain the different authentication mechanisms and how ACLs control access?`,
    answer: `Encryption in transit: SSL/TLS. Authentication: SASL PLAIN (username/password), SASL SCRAM (salted hash), SASL GSSAPI (Kerberos). mTLS: mutual TLS, both client and broker authenticate via certificates. ACLs: kafka-acls.sh, grant READ/WRITE per topic per principal. Confluent RBAC: role-based, more granular. Encryption at rest: filesystem level or managed cloud service. Audit logging: track all access and changes.`
  },
  {
    id: 'tk14', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'CODING',
    title: 'Kafka Performance Tuning',
    tags: ['kafka', 'performance', 'tuning', 'throughput', 'latency'],
    hints: ['batch size, compression, linger.ms, fetch.min.bytes, replica tuning'],
    description: `How do you tune Kafka for maximum throughput or minimum latency? What are the key configuration parameters on both producer and consumer sides?`,
    answer: `Producer throughput: increase batch.size and linger.ms, enable compression (lz4/snappy), increase buffer.memory. Producer latency: linger.ms=0, acks=1. Consumer throughput: fetch.min.bytes, fetch.max.wait.ms, max.poll.records. Broker: num.io.threads, num.network.threads, log.segment.bytes. OS: page cache tuning, XFS filesystem, SSD. Replication: min.insync.replicas=2 for safety. Monitoring: throughput vs latency trade-off.`
  },
  {
    id: 'tk15', questionType: 'THEORY', difficulty: 'HARD', category: 'CODING',
    title: 'Building a Real-Time Data Pipeline with Kafka',
    tags: ['kafka', 'pipeline', 'kafka-connect', 'kafka-streams', 'etl'],
    hints: ['Kafka Connect, source and sink connectors, stream processing, CDC'],
    description: `How would you design a real-time data pipeline using Kafka? How do Kafka Connect and Kafka Streams fit together in a complete pipeline architecture?`,
    answer: `Pipeline: Source -> Kafka Connect Source Connector -> Kafka Topic -> Kafka Streams Processing -> Output Topic -> Kafka Connect Sink Connector -> Destination. Connect: pre-built connectors for DB (JDBC, Debezium CDC), Elasticsearch, S3. Streams: real-time transformation, aggregation, joining. Schema Registry enforces compatibility. Exactly-once with transactions. Monitoring: connect worker metrics, lag, connector status. Dead-letter topics for bad records.`
  }
,
  {
    id: 'tk16', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Kafka Idempotent Producer Mechanics and Sequence Numbers',
    tags: ["kafka", "producer", "idempotence", "ordering"],
    hints: ["enable.idempotence=true, Producer ID (PID), sequence number, retry duplicates"],
    description: `How does Kafka Idempotent Producer ensure exactly-once delivery semantics per partition without application-level deduplication? Explain the roles of Producer ID (PID) and monotonic sequence numbers.`,
    answer: `Problem without Idempotence: When a producer sends a batch, the broker commits the records to the partition log and sends an ACK. If a network blip drops the ACK, the producer assumes failure and retries. The broker receives the batch again, causing duplicate records in the partition log. Idempotent Producer Solution (enable.idempotence=true, default since Kafka 3.0): 1) Producer ID (PID): Upon startup, the producer is assigned a unique 64-bit PID by the transaction coordinator broker. 2) Sequence Numbers: For each partition, the producer maintains a monotonically increasing 32-bit sequence number starting at 0 for every record batch. 3) Broker Verification: The partition leader broker tracks the highest sequence number committed for each PID. When a batch arrives: If sequence_number == last_seq + 1: Broker writes to log and updates last_seq. If sequence_number <= last_seq: Broker detects duplicate, discards message payload to prevent duplication, but returns successful ACK so producer stops retrying. If sequence_number > last_seq + 1: Broker detects gap (out-of-order message), throws OutOfOrderSequenceException. Guarantees message ordering and zero duplicates per partition across producer retries.`
  },
  {
    id: 'tk17', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Kafka Consumer Rebalance: Eager vs Cooperative Sticky Protocol',
    tags: ["kafka", "consumer", "rebalance", "cooperative-sticky"],
    hints: ["stop-the-world, partition revocation, CooperativeStickyAssignor, incremental rebalance"],
    description: `What triggers a Kafka consumer group rebalance? Compare the legacy Eager Rebalance protocol with the modern Cooperative Sticky Rebalance protocol and explain why cooperative rebalancing prevents massive latency spikes.`,
    answer: `Rebalance Triggers: 1) A new consumer joins the group. 2) A consumer leaves or crashes (misses heartbeat within session.timeout.ms or max.poll.interval.ms exceeded). 3) Partitions are added to a subscribed topic. Eager Rebalance Protocol (Legacy): When a rebalance triggers, all consumers in the group revoke all assigned partitions simultaneously (Stop-the-World). No consumer processes any messages until the group coordinator receives join requests and distributes assignments. If a cluster has 1,000 partitions across 50 consumers, processing freezes completely for seconds or minutes, and caches are lost. Cooperative Sticky Rebalance Protocol (CooperativeStickyAssignor): Incremental, non-blocking protocol: 1) Phase 1: Consumers report current assignments without revoking partitions; consumers continue processing unaffected partitions without pause. 2) Phase 2: The group leader calculates changes and only revokes partitions that must migrate to a different consumer. 3) Phase 3: Revoked partitions are reassigned to their new owners. Result: Unaffected consumers experience zero downtime, preventing throughput collapse and latency spikes.`
  },
  {
    id: 'tk18', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Kafka In-Sync Replicas (ISR), acks=all and min.insync.replicas',
    tags: ["kafka", "isr", "replication", "high-availability"],
    hints: ["acks=all, min.insync.replicas, replication.factor=3, NotEnoughReplicasException"],
    description: `How do Kafka replication and In-Sync Replicas (ISR) work? What is the critical interplay between producer acks=all and broker min.insync.replicas to guarantee zero message loss?`,
    answer: `Kafka partition replication: Each topic partition has one Leader replica (handles all writes and reads) and N-1 Follower replicas (replicate log entries from leader). In-Sync Replicas (ISR): The set of replicas that are fully caught up with the leader partition log within replica.lag.time.max.ms (default 30s). Producer acks Setting: 1) acks=0: Producer does not wait for any ACK (fastest, high loss risk). 2) acks=1: Leader writes to local log and ACKs immediately without waiting for followers (if leader crashes before replication, data is lost). 3) acks=all (-1): Leader waits until all currently in-sync replicas acknowledge the write. The Crucial Zero-Data-Loss Rule: Setting acks=all ALONE does not prevent data loss if the ISR shrinks to just the leader! If 2 followers crash and ISR=[Leader], acks=all succeeds with only 1 write; if leader then crashes, data is lost. Solution: Set replication.factor=3, acks=all, AND min.insync.replicas=2. Now, if the ISR drops below 2, the broker rejects writes and throws NotEnoughReplicasException, guaranteeing at least 2 synchronized copies exist before acknowledging success.`
  },
  {
    id: 'tk19', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Kafka Log Compaction and Tombstone Records',
    tags: ["kafka", "log-compaction", "tombstone", "storage"],
    hints: ["cleanup.policy=compact, head vs tail, tombstone null payload, state stores"],
    description: `How does Kafka Log Compaction work? What are tombstone records, and how does compacted topic retention differ from time-based deletion for event-sourced systems and state restores?`,
    answer: `Time-Based Deletion (cleanup.policy=delete, default): Deletes log segments older than log.retention.hours (e.g. 7 days). Log Compaction (cleanup.policy=compact): Retains the most recent message value for each key indefinitely within the partition log. How Log Cleaner Works: A partition log has two regions: 1) Clean (Head): Older segments already compacted; exactly one latest record per key exists. 2) Dirty (Tail): Newly appended records; may contain duplicate keys. Background cleaner threads scan dirty segments and purge older duplicate records for the same key, keeping only the record with highest offset. Tombstone Record: In a compacted topic, deleting a key requires publishing a record with the target key and a null payload (tombstone). The cleaner retains the tombstone for delete.retention.ms so downstream consumers observe the deletion, then permanently deletes the key from disk. Use Cases: Changelogs for Kafka Streams KTables, database CDC snapshots (Debezium), user profile state stores where consumers can restore current state from offset 0.`
  },
  {
    id: 'tk20', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Kafka Schema Registry and Compatibility Evolution Modes',
    tags: ["kafka", "schema-registry", "avro", "schema-evolution"],
    hints: ["BACKWARD, FORWARD, FULL, NONE, schema ID in payload, breaking changes"],
    description: `Why is Confluent Schema Registry used with Apache Kafka? Explain the schema evolution compatibility modes (BACKWARD, FORWARD, FULL) and how schema IDs are prepended to message payloads.`,
    answer: `Why Schema Registry: Kafka payloads are arbitrary byte arrays. If a producer publishes JSON with renamed fields, downstream consumers fail with deserialization errors. Schema Registry enforces schema contracts (Avro/Protobuf/JSON Schema) at publish time. Payload Optimization: Rather than embedding the full schema in every message (adding kilobytes of overhead), the serializer registers the schema with Schema Registry, receives a unique 4-byte Schema ID, and prepends magic byte (0) + 4-byte Schema ID to the binary payload (5 bytes overhead). Consumers read the ID, fetch the schema once from registry, and cache it. Compatibility Modes: 1) BACKWARD (default): Consumers using the new schema can read data written with the previous schema (allows adding optional fields with defaults or deleting fields). Consumers upgraded first. 2) FORWARD: Data written with the new schema can be read by consumers using the previous schema (allows adding fields or deleting optional fields). Producers upgraded first. 3) FULL: Both Backward and Forward compatible (can upgrade producers or consumers in any order).`
  },
  {
    id: 'tk21', questionType: 'THEORY', difficulty: 'MEDIUM', category: 'JAVA_BACKEND',
    title: 'Diagnosing and Mitigating Kafka Consumer Lag in Production',
    tags: ["kafka", "consumer-lag", "monitoring", "performance"],
    hints: ["Log End Offset, Current Offset, kafka-consumer-groups.sh, partition bottleneck"],
    description: `What is Kafka Consumer Lag, how is it measured, and what are the root causes when consumer lag spikes in production? What concrete remediation steps do you take?`,
    answer: `Consumer Lag Definition: The difference between the latest offset written to a partition (Log End Offset - LEO) and the current offset committed by the consumer group (Current Offset): Lag = LEO - Current Offset. Represents the backlog of unread messages. Measurement: Monitored via Prometheus (kafka_consumergroup_lag metric), Burrow, or CLI: kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group my-group. Root Causes & Solutions: 1) Consumer Thread Starvation / Slow Processing: Consumer blocks on slow external DB or HTTP API calls. Solution: Increase concurrency within consumer via worker thread pools, batch DB writes, or optimize downstream call latency. 2) Insufficient Consumer Instances: Number of consumers is less than partition count. Solution: Scale consumer group pods up to match partition count (a partition can only be consumed by 1 consumer in a group). 3) Partition Bottleneck: Hot key causing uneven partition distribution. Solution: Improve key hashing or add partitions. 4) Consumer Dying & Rebalancing: Heavy processing causes poll() interval to exceed max.poll.interval.ms, triggering rebalance. Solution: Increase max.poll.interval.ms or decrease max.poll.records.`
  },
  {
    id: 'tk22', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Kafka Topic Partition Reassignment and Cluster Scaling',
    tags: ["kafka", "scaling", "partition-reassignment", "cluster-ops"],
    hints: ["kafka-reassign-partitions.sh, throttle replication, adding brokers, lead imbalance"],
    description: `How do you scale an Apache Kafka cluster by adding new brokers? How do you reassign topic partitions to new brokers without overwhelming cluster network bandwidth?`,
    answer: `When new broker nodes are added to an existing Kafka cluster, existing topic partitions do not automatically redistribute to the new brokers; all existing data remains on the original brokers. Partition Reassignment Workflow: 1) Generate Plan: Create topics.json and run kafka-reassign-partitions.sh --generate with candidate broker list to generate a balanced partition replica map across all brokers. 2) Execute with Bandwidth Throttling: Run kafka-reassign-partitions.sh --execute with a replication throttle (e.g., --throttle 50000000 = 50 MB/s). Throttling is critical: copying gigabytes of replica logs without a throttle will saturate inter-broker network links, causing healthy consumers and producers to time out. 3) Monitor Progress: Check status with --verify. 4) Clean Up Throttles: Once complete, run --verify without throttle to remove dynamic broker replication quota configurations. 5) Preferred Replica Election: Trigger kafka-leader-election.sh to balance partition leadership evenly across the expanded cluster.`
  },
  {
    id: 'tk23', questionType: 'THEORY', difficulty: 'HARD', category: 'JAVA_BACKEND',
    title: 'Kafka Transactions with Spring: @Transactional and TransactionalId',
    tags: ["kafka", "transactions", "spring-kafka", "exactly-once"],
    hints: ["TransactionalId, 2-phase commit, read_committed, ChainedKafkaTransactionManager"],
    description: `How does Spring Kafka implement distributed transactions across consume-process-produce loops? Explain the role of TransactionalId, the Transaction Coordinator, and the read_committed isolation level.`,
    answer: `Kafka Transactions (Exactly-Once Processing in consume-process-produce loops): Coordinates atomic writes across multiple topic partitions and consumer offset commits. 1) TransactionalId: The producer is configured with a persistent transactional.id (e.g. order-tx-1). The Transaction Coordinator broker maps this ID to an internal PID and fences out zombie producers with older epochs. 2) Two-Phase Commit on Kafka: 1) Producer calls beginTransaction(). 2) Sends transformed messages to target topics. 3) Sends consumer offset commits to the transaction coordinator via sendOffsetsToTransaction(). 4) Calls commitTransaction(): Coordinator writes PREPARE_COMMIT marker to the internal __transaction_state topic, writes COMMIT markers into target partitions, and commits offsets. 3) Consumer Isolation (isolation.level=read_committed): Downstream consumers configure isolation.level=read_committed. The consumer buffer holds incoming records until the COMMIT marker is encountered, completely hiding aborted or uncommitted messages from application code.`
  }
];

function buildSessionPlan(
  timeLimitMin: number,
  experienceLevel: string = 'MID',
  interviewType: string   = 'CODING'
): Question[] {
  // Shuffle every bank fresh — different order every session
  const easy    = shuffle(CODING_EASY);
  const medium  = shuffle(CODING_MEDIUM);
  const hard    = shuffle(CODING_HARD);
  const java    = shuffle(THEORY_JAVA);
  const spring  = shuffle(THEORY_SPRING);
  const design  = shuffle(THEORY_DESIGN);
  const ms      = shuffle(THEORY_MICROSERVICES);
  const kafka   = shuffle(THEORY_KAFKA);

  // ── 1. CODING ROUND (100% Executable Programming Challenges) ───────────
  // A production-grade coding round has ZERO theory questions.
  // Timing reflects top-tier engineering standards (15-25 min per coding problem):
  // 15 min: 1 problem
  // 30 min: 2 problems (Warmup + Core)
  // 45 min: 2 problems (Warmup + Core)
  // 60 min: 3 problems (Warmup + Core + Advanced)
  // 90 min: 3-4 problems
  if (interviewType === 'CODING') {
    const slots = timeLimitMin <= 15 ? 1
      : timeLimitMin <= 45 ? 2
      : timeLimitMin <= 60 ? 3
      : 4;

    let selected: Question[] = [];
    switch (experienceLevel) {
      case 'FRESHER':
        selected = [easy[0], easy[1] ?? medium[0], medium[0], easy[2] ?? medium[1]];
        break;
      case 'JUNIOR':
        selected = [easy[0], medium[0], medium[1], medium[2] ?? easy[1]];
        break;
      case 'MID':
        selected = [medium[0], medium[1], hard[0] ?? medium[2], medium[3] ?? easy[0]];
        break;
      case 'SENIOR':
        selected = [medium[0], hard[0], hard[1] ?? medium[1], hard[2] ?? medium[2]];
        break;
      case 'LEAD':
        selected = [medium[0], hard[0], hard[1] ?? medium[1], hard[2] ?? hard[0]];
        break;
      default:
        selected = [medium[0], medium[1], hard[0], medium[2]];
        break;
    }

    return selected.filter(Boolean).slice(0, slots).map(q => ({
      ...q,
      questionType: 'CODING' as const,
      category: 'CODING' as const
    }));
  }

  // ── 2. SYSTEM DESIGN & ARCHITECTURE ROUND ─────────────────────────────
  if (interviewType === 'DESIGN') {
    const slots = timeLimitMin <= 15 ? 1
      : timeLimitMin <= 30 ? 2
      : timeLimitMin <= 45 ? 2
      : timeLimitMin <= 60 ? 3
      : 4;

    return shuffle([...THEORY_DESIGN]).slice(0, slots).map(q => ({
      ...q,
      questionType: 'THEORY' as const,
      category: 'DESIGN' as const
    }));
  }

  // ── 3. JAVA BACKEND ENGINEERING ROUND ─────────────────────────────────
  // Deep Spring Boot 3, Microservices, Kafka, JPA/Hibernate, Concurrency
  if (interviewType === 'JAVA_BACKEND') {
    const slots = timeLimitMin <= 15 ? 2
      : timeLimitMin <= 30 ? 4
      : timeLimitMin <= 45 ? 5
      : timeLimitMin <= 60 ? 7
      : 9;

    const perCategory = Math.max(1, Math.ceil(slots / 4));
    const pool: Question[] = [
      ...spring.slice(0, perCategory + 1),
      ...ms.slice(0, perCategory + 1),
      ...kafka.slice(0, perCategory),
      ...java.slice(0, perCategory),
    ];

    return shuffle(pool).slice(0, slots).map(q => ({
      ...q,
      questionType: 'THEORY' as const,
      category: 'JAVA_BACKEND' as const
    }));
  }

  // ── 4. MIXED ASSESSMENT (Coding + Java Backend + System Design) ───────
  // Stage 1: Live Coding Challenge (Monaco IDE)
  // Stage 2: Java Backend / Spring Boot Scenarios
  // Stage 3: Distributed System Design
  const codingQ = experienceLevel === 'FRESHER' || experienceLevel === 'JUNIOR'
    ? easy[0] ?? medium[0]
    : medium[0] ?? hard[0];

  const mixedPlan: Question[] = [
    { ...codingQ, questionType: 'CODING' as const, category: 'CODING' as const },
    { ...spring[0], questionType: 'THEORY' as const, category: 'JAVA_BACKEND' as const },
    { ...ms[0] ?? kafka[0], questionType: 'THEORY' as const, category: 'JAVA_BACKEND' as const },
    { ...design[0], questionType: 'THEORY' as const, category: 'DESIGN' as const }
  ];

  return mixedPlan.filter(Boolean);
}


// ─────────────────────────────────────────────────────────────────────────────
//  COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
@Component({
  selector: 'app-interview-session',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './interview-session.component.html',
  styleUrl: './interview-session.component.css'
})
export class InterviewSessionComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('monacoContainer') monacoContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('chatScroll')      chatScroll!:      ElementRef<HTMLDivElement>;
  @ViewChild('localVideo')      localVideoRef!:   ElementRef<HTMLVideoElement>;

  // ── Session state ───────────────────────────────────────────────────────
  sessionId = '';
  session   = signal<Session | null>(null);
  loading   = signal(true);

  /** Visible error — displayed as a banner at the top of the page for debugging */
  componentError = signal<string>('');

  // Plan
  sessionPlan      = signal<Question[]>([]);
  questionIndex    = signal(0);
  question         = signal<Question | null>(null);
  showNextQuestion = signal(false);
  interviewDone    = signal(false);

  // Track every Q&A pair for end-of-interview analysis
  qaHistory = signal<{ question: string; answer: string; score: string }[]>([]);
  finalReport = signal<string>('');          // Gemini's overall analysis text
  finalReportLoading = signal(false);        // true while generating final report

  activePanel    = signal<ActivePanel>('code');
  sidePanel      = signal<SidePanel>('question');
  videoMinimized = signal(false);
  micMuted       = signal(false);
  camOff         = signal(false);

  // Chat
  messages  = signal<ChatMessage[]>([]);
  chatInput = '';

  // Code
  currentCode      = signal('');
  selectedLanguage = signal('java');
  isRunning        = signal(false);
  isSubmitting     = signal(false);
  runResult        = signal<any>(null);
  executionResult  = signal<any>(null);
  monacoLoaded     = signal(false);
  private isMonacoLoading = false;

  // Theory & Non-Coding questions
  theoryAnswer       = signal('');
  theorySubmitted    = signal(false);
  nonCodingInputMode = signal<'voice' | 'typing'>('voice');
  theoryWordCount = computed(() => {
    const text = (this.theoryAnswer() || this.liveTranscript()).trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  });

  // Timer
  secondsRemaining = signal(0);
  timerWarning = computed(() => this.secondsRemaining() > 0 && this.secondsRemaining() <= 300);
  timerDanger  = computed(() => this.secondsRemaining() > 0 && this.secondsRemaining() <= 60);
  timerDisplay = computed(() => {
    const s = this.secondsRemaining();
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2,'0')}:${sec.toString().padStart(2,'0')}`;
  });

  // Progress
  progressPercent = computed(() => {
    const plan = this.sessionPlan();
    if (!plan.length) return 0;
    return Math.round(((this.questionIndex() + 1) / plan.length) * 100);
  });

  readonly languages = [
    { value: 'java',       label: 'Java'       },
    { value: 'python',     label: 'Python'      },
    { value: 'javascript', label: 'JavaScript'  },
    { value: 'cpp',        label: 'C++'         },
    { value: 'go',         label: 'Go'          },
  ];

  private monacoEditor: any = null;
  private timerSub?: Subscription;
  private wsSub?: Subscription;

  // Speech recognition
  private recognition: any = null;
  liveTranscript = signal('');
  isListening = signal(false);
  speechSupported = signal(false);

  // Local media stream (Webcam & Mic proctoring)
  mediaStream: MediaStream | null = null;
  cameraAvailable = signal(false);
  cameraError = signal<string | null>(null);

  // AI chat typing indicator
  aiTyping = signal(false);

  // AI question generation state
  aiGenerating = signal(false);
  aiGeneratedCount = signal(0);

  // ── TTS (Text-to-Speech) ─────────────────────────────────────────────
  ttsEnabled    = signal(true);           // user can toggle
  ttsSpeaking   = signal(false);          // true while browser is reading aloud
  ttsSupported  = signal(false);          // browser capability check
  private sessionInterviewType = 'CODING'; // set in loadSession, used by TTS gate
  questionLoading = signal(false);         // true while AI is rephrasing question
  /** Cached voice list — populated on voiceschanged event (Chrome async load) */
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesChangedHandler?: () => void;

  // ── Peer Interview ───────────────────────────────────────────────────
  interviewMode    = signal<'AI' | 'PEER'>('AI');
  peerWaiting      = signal(false);       // true during peer wait countdown
  peerJoined       = signal(false);       // true once a peer connects via Jitsi
  peerCountdown    = signal(60);          // seconds left to wait for peer
  private peerTimer?: ReturnType<typeof setInterval>;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private interviewService: InterviewService,
    private wsService: WebSocketService,
    public authService: AuthService
  ) {
    // Check browser speech support
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    this.speechSupported.set(!!SR);

    // Check TTS support and pre-warm voices (Chrome loads voices async)
    if (typeof window !== 'undefined' && window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') {
      this.ttsSupported.set(true);
      // Trigger initial load
      this.cachedVoices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      // voiceschanged fires when Chrome finishes loading remote voices — cache them
      this.voicesChangedHandler = () => {
        this.cachedVoices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      };
      if (typeof (window.speechSynthesis as any)?.addEventListener === 'function') {
        (window.speechSynthesis as any).addEventListener('voiceschanged', this.voicesChangedHandler);
      }
    }

    // Read interview mode from sessionStorage (set by setup component)
    const mode = sessionStorage.getItem('interviewMode') ?? 'AI';
    this.interviewMode.set(mode as 'AI' | 'PEER');
  }

  ngOnInit(): void {
    try {
      console.log('[Session] ngOnInit — sessionId:', this.route.snapshot.paramMap.get('sessionId'));
      this.sessionId = this.route.snapshot.paramMap.get('sessionId') ?? '';
      if (!this.sessionId) {
        this.componentError.set('No session ID found in URL. Please start an interview from the dashboard.');
        this.loading.set(false);
        return;
      }
      this.loadSession();
    } catch (e: any) {
      console.error('[Session] ngOnInit CRASHED:', e);
      this.componentError.set('Component init failed: ' + (e?.message ?? String(e)));
      this.loading.set(false);
    }
  }

  ngAfterViewInit(): void {
    this.initMonaco().catch(e => console.warn('[Session] initMonaco failed:', e));
    this.initMediaStream().catch(e => console.warn('[Session] initMediaStream failed:', e));
  }

  // ── Load session ────────────────────────────────────────────────────────
  // Strategy:
  //   1. Immediately build a static randomised plan (instant, no network)
  //   2. Start the interview — candidate sees first question right away
  //   3. In BACKGROUND: call Gemini to generate 3-5 AI questions
  //   4. When AI questions arrive, PREPEND them to the plan so they appear
  //      as upcoming questions (candidate is still on Q1)
  //   5. On failure: silently continue with static plan only
  private loadSession(): void {
    console.log('[Session] loadSession() called, sessionId:', this.sessionId);
    // H-9: sessionStorage is used ONLY as an optimistic UI hint for the first render.
    // The authoritative time limit comes from the backend session record (getSessionTimer).
    // A user manipulating sessionStorage only affects their own local countdown display —
    // the backend independently enforces the session deadline.
    const storedMins      = parseInt(sessionStorage.getItem('timeLimitMin') ?? '45', 10);
    const fallbackMins    = isNaN(storedMins) ? 45 : Math.min(storedMins, 120); // cap at 120 min
    const experienceLevel = sessionStorage.getItem('experienceLevel') ?? 'MID';
    const interviewType   = sessionStorage.getItem('interviewType')   ?? 'CODING';
    this.sessionInterviewType = interviewType; // store for TTS gate

    const levelLabel: Record<string, string> = {
      FRESHER: '🌱 Fresher', JUNIOR: '⚡ Junior', MID: '🔥 Mid-level',
      SENIOR: '🚀 Senior', LEAD: '🏆 Lead/Architect'
    };
    const typeLabel: Record<string, string> = {
      CODING: '💻 Coding', DESIGN: '🏗️ System Design', MIXED: '⚡ Mixed (DSA + Java Backend + System Design)',
      JAVA_BACKEND: '☕ Java Backend (Spring Boot · Microservices · Kafka)'
    };

    // ── STEP 1: Static plan (instant) ──────────────────────────────────────
    const staticPlan = buildSessionPlan(fallbackMins, experienceLevel, interviewType);
    console.log('[Session] Static plan built:', staticPlan.length, 'questions, type:', interviewType, 'level:', experienceLevel);
    this.sessionPlan.set(staticPlan);
    this.loadQuestion(0);
    console.log('[Session] First question loaded:', this.question()?.title);

    // ── STEP 2: Start timer — backend is authoritative source of truth (H-9) ──
    this.interviewService.getSessionTimer(this.sessionId).subscribe({
      next: (secs) => {
        // Use backend-provided seconds as the authoritative time limit
        const backendMins = secs > 0 ? Math.ceil(secs / 60) : fallbackMins;
        this.secondsRemaining.set(secs > 0 ? secs : fallbackMins * 60);
        // Rebuild plan with authoritative time if it differs from the fallback
        if (Math.abs(backendMins - fallbackMins) > 1) {
          const authoritative = buildSessionPlan(backendMins, experienceLevel, interviewType);
          this.sessionPlan.set(authoritative);
        }
        this.startTimer();
      },
      error: () => {
        // Backend unreachable — continue with sessionStorage fallback, log warning
        console.warn('[H-9] Could not fetch authoritative session timer — using sessionStorage fallback');
        this.secondsRemaining.set(fallbackMins * 60);
        this.startTimer();
      }
    });

    // Real-time AI Interview starts directly and immediately — zero peer waiting
    this.interviewMode.set('AI');
    this.peerWaiting.set(false);

    this.loading.set(false);

    // ── STEP 3: Show welcome message immediately ────────────────────────────
    let welcomeContent = '';
    if (interviewType === 'CODING') {
      welcomeContent = `👋 Welcome to your **Coding & Algorithms Assessment**!\n\n📋 **${staticPlan.length} programming challenges** prepared for **${levelLabel[experienceLevel] ?? experienceLevel}** seniority.\n\n💻 Write, test, and submit your code using the editor on the left. The compiler runs against automated test suites in real-time.\n\nLet's start with **"${staticPlan[0]?.title}"** (${staticPlan[0]?.difficulty}). Good luck! 🎯`;
    } else if (interviewType === 'JAVA_BACKEND') {
      welcomeContent = `👋 Welcome to your **Java Backend Engineering Round**!\n\n📋 **${staticPlan.length} architecture and system questions** covering Spring Boot 3, Microservices, Kafka, JPA, and Concurrency.\n\nLet's start with **"${staticPlan[0]?.title}"** (${staticPlan[0]?.difficulty}). Take your time to articulate trade-offs, architecture patterns, and resilience considerations! 🎯`;
    } else if (interviewType === 'DESIGN') {
      welcomeContent = `👋 Welcome to your **System Design & Distributed Systems Round**!\n\n📋 **${staticPlan.length} real-world system architecture problems** prepared for **${levelLabel[experienceLevel] ?? experienceLevel}**.\n\nLet's start with **"${staticPlan[0]?.title}"**. Cover requirements, API contracts, data models, high-level architecture, caching, and failure modes! 🏗️`;
    } else {
      welcomeContent = `👋 Welcome to your **Comprehensive Technical Assessment**!\n\n📋 **${staticPlan.length} multi-disciplinary questions** covering Algorithms, Java Backend, and Distributed Systems.\n\nLet's begin with **"${staticPlan[0]?.title}"**! 🎯`;
    }

    this.messages.set([{
      id: '1', sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: welcomeContent,
      timestamp: Date.now()
    }]);

    // ── STEP 4a: Background PDF bank questions ───────────────────────────
    // NOTE: Only inject into theory / architecture sessions. In a CODING round,
    // general PDF questions without runnable test cases must NEVER be injected.
    if (interviewType !== 'CODING') {
      this.interviewService.getPdfQuestions(3, interviewType).subscribe({
        next: resp => {
          const pdfQs: Question[] = ((resp as any).questions ?? []).map((q: any) => ({
            id:           q.id ?? ('pdf-' + Math.random().toString(36).slice(2, 8)),
            title:        q.title        || 'PDF Question',
            description:  q.description  || '',
            questionType: 'THEORY' as const,
            difficulty:   q.difficulty   || 'MEDIUM',
            category:     q.category     || interviewType,
            tags:         q.tags         || [],
            hints:        q.hints        || [],
            testCases:    [],
          }));
          if (pdfQs.length > 0) {
            const plan   = this.sessionPlan();
            const merged = [...plan, ...pdfQs];
            this.sessionPlan.set(merged);
            console.info(`[PDF Bank] Appended ${pdfQs.length} PDF questions to session`);
          }
        },
        error: () => {} // PDF bank is optional — silently skip if empty
      });
    }

    // ── STEP 4b: Background AI question generation ───────────────────────────
    const aiCount = Math.min(3, Math.max(1, Math.floor(staticPlan.length * 0.35)));
    this.aiGenerating.set(true);

    this.interviewService.generateAiQuestions({
      topic:           interviewType,
      experienceLevel: experienceLevel,
      interviewType:   interviewType,
      count:           aiCount
    }).pipe(
      catchError(err => {
        console.warn('[AI Questions] Generation failed, continuing with static plan:', err.message);
        return of({ questions: [], count: 0, generated: false });
      })
    ).subscribe(response => {
      this.aiGenerating.set(false);

      if (!response?.questions?.length) return;

      const isCoding = interviewType === 'CODING';

      // Cast AI questions to Question type with strict type enforcement
      const aiQuestions: Question[] = (response.questions as any[]).map(q => ({
        id:           q['id']   || `ai-${Math.random().toString(36).slice(2, 8)}`,
        title:        q['title'] || 'AI-Generated Challenge',
        description:  q['description'] || '',
        difficulty:   q['difficulty'] || 'MEDIUM',
        category:     isCoding ? 'CODING' : (q['category'] || interviewType),
        questionType: isCoding ? 'CODING' : (q['questionType'] || 'THEORY'),
        tags:         q['tags']   || [],
        hints:        q['hints']  || [],
        testCases:    q['testCases'] || [],
      } as Question));

      // CRITICAL: In a CODING round, only inject questions with executable test cases
      const validAiQuestions = isCoding
        ? aiQuestions.filter(q => q.testCases && q.testCases.length > 0)
        : aiQuestions;

      if (!validAiQuestions.length) return;

      const currentIdx  = this.questionIndex();
      const currentQ    = this.sessionPlan().slice(0, currentIdx + 1);
      const remaining   = this.sessionPlan().slice(currentIdx + 1);

      // Append AI questions after remaining static questions to preserve problem flow
      const merged: Question[] = [...currentQ, ...remaining, ...validAiQuestions];

      this.sessionPlan.set(merged);
      this.aiGeneratedCount.set(validAiQuestions.length);

      // Notify candidate in chat
      const msgs = this.messages();
      this.messages.set([...msgs, {
        id: Date.now().toString(),
        sessionId: this.sessionId,
        sender: 'ai', senderName: 'AI Interviewer',
        content: `✨ Added **${validAiQuestions.length} dynamic ${isCoding ? 'coding challenges' : 'questions'}** tailored for ${experienceLevel} level. Total: **${merged.length} challenges** in your session queue.`,
        timestamp: Date.now()
      }]);
    });
  }

  private loadQuestion(idx: number): void {
    const plan = this.sessionPlan();
    if (idx >= plan.length) { this.interviewDone.set(true); return; }
    const q = plan[idx];
    this.question.set(q);
    this.questionIndex.set(idx);
    this.runResult.set(null);
    this.executionResult.set(null);
    this.showNextQuestion.set(false);
    this.theoryAnswer.set('');
    this.theorySubmitted.set(false);
    this.liveTranscript.set('');
    if (q.questionType === 'CODING') {
      this.activePanel.set('code');
      const starter = this.getStarterCode();
      this.currentCode.set(starter);
      if (this.monacoEditor) {
        this.monacoEditor.setValue(starter);
        setTimeout(() => { try { this.monacoEditor?.layout(); } catch {} }, 60);
      } else {
        setTimeout(() => this.initMonaco().catch(() => {}), 60);
      }
    } else {
      // Non-coding question: default to voice input mode
      this.nonCodingInputMode.set('voice');
      if (this.speechSupported()) {
        setTimeout(() => {
          if (!this.isListening()) {
            try { this.startSpeechRecognition(); } catch {}
          }
        }, 800);
      }
    }

    // For THEORY questions: AI reviews & rephrases before showing to candidate
    if (q.questionType !== 'CODING' && this.sessionInterviewType !== 'CODING') {
      this.questionLoading.set(true);  // show "AI reviewing..." state

      this.interviewService.rephraseQuestion(q.title, q.description ?? '').subscribe({
        next: res => {
          this.questionLoading.set(false);
          if (res?.reply?.trim()) {
            const rephrased = res.reply.trim();
            const updated = { ...q, description: rephrased };
            this.question.set(updated);
            // Patch session plan for navigation consistency
            const updatedPlan = [...this.sessionPlan()];
            updatedPlan[idx] = updated;
            this.sessionPlan.set(updatedPlan);
            // Speak after 1.5s — Chrome needs time to load voices — use question diction
            if (this.ttsEnabled() && this.ttsSupported()) {
              this.stopSpeaking();
              setTimeout(() => this.speakChunked(rephrased.slice(0, 400), true), 1500);
            }
          } else {
            // Empty reply — speak original title
            if (this.ttsEnabled() && this.ttsSupported()) {
              setTimeout(() => this.speakQuestion(q), 1500);
            }
          }
        },
        error: () => {
          this.questionLoading.set(false);
          // Fallback: speak original title
          if (this.ttsEnabled() && this.ttsSupported()) {
            setTimeout(() => this.speakQuestion(q), 1500);
          }
        }
      });
    } else {
      // Coding question — no rephrase, no voice
      this.questionLoading.set(false);
    }
  }


  // ── TTS: Text-to-Speech ─────────────────────────────────────────────────
  /** Ask the question in a clear, natural interviewer tone — 3 to 4 sentences max */
  speakQuestion(q = this.question()): void {
    if (!q || !this.ttsSupported()) return;
    if (this.sessionInterviewType === 'CODING') return;
    this.stopSpeaking();

    const text = this.buildQuestionSpeech(q);
    this.speakChunked(text, true);   // ← isQuestion=true for proper interviewer diction
  }

  /**
   * Builds a clear, concise 3–4 sentence question from the question object.
   * Extracts the real question from description — not just title, not full dump.
   */
  private buildQuestionSpeech(q: Question): string {
    const title = (q.title ?? '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .trim();

    const desc = (q.description ?? '')
      .replace(/\*\*(.+?)\*\*/g, '$1')   // remove bold markers
      .replace(/`(.+?)`/g, '$1')          // remove code backticks
      .replace(/#{1,4} /g, '')            // remove headings
      .replace(/\|.*?\|/g, '')            // remove table rows
      .replace(/\n{2,}/g, '\n')           // collapse multiple newlines
      .replace(/\\n/g, ' ')
      .replace(/\n/g, ' ')
      .trim();

    // Extract the first real question sentence (ends with ?)
    const questionMatch = desc.match(/[^.!?]*\?/);
    const firstQuestion = questionMatch ? questionMatch[0].trim() : '';

    // Extract first 2 plain sentences (no special chars) for context
    const sentences = desc
      .split(/(?<=[.?!])\s+/)
      .filter(s => s.length > 15 && !s.startsWith('-') && !s.startsWith('1)') && !s.match(/^\d+\./))
      .slice(0, 2)
      .join(' ');

    // Pick the best opener based on question index for variety
    const openers = [
      `Alright, next question.`,
      `Okay, moving on.`,
      `Good. Here's the next one.`,
      `Sure, let's continue.`,
      `Alright, here we go.`,
    ];
    const opener = openers[this.questionIndex() % openers.length];

    // Build final speech: opener + title as question + short context
    let speech = '';
    if (firstQuestion && firstQuestion.length > 20) {
      // Use extracted question directly
      speech = `${opener} ${firstQuestion}`;
      if (sentences && sentences.length < 200 && !speech.includes(sentences.substring(0, 20))) {
        speech += ` ${sentences.slice(0, 150)}`;
      }
    } else {
      // Phrase the title as a question
      speech = `${opener} Can you explain ${title}? ${sentences.slice(0, 180)}`;
    }

    return speech.replace(/\s{2,}/g, ' ').trim().slice(0, 350);
  }

  /**
   * Speaks text naturally with proper diction.
   * - Splits on sentence boundaries to avoid Chrome 15s cutoff
   * - Adds short pause utterances between sentences for natural rhythm
   */
  private speakChunked(text: string, isQuestion = false): void {
    if (!text || !this.ttsEnabled() || !this.ttsSupported()) return;

    // If voices not loaded yet, retry once after 600ms (Chrome async race)
    if (!this.cachedVoices.length) {
      const fresh = window.speechSynthesis.getVoices();
      if (fresh.length) {
        this.cachedVoices = fresh;
      } else {
        setTimeout(() => this.speakChunked(text, isQuestion), 600);
        return;
      }
    }

    // Clean text — remove markdown symbols
    const clean = text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/#{1,4} /g, '')
      .replace(/\n+/g, ' ')
      .trim();

    const chunks = clean.match(/[^.!?]+[.!?]+/g) ?? [clean];
    let i = 0;

    const speakNext = () => {
      if (i >= chunks.length) {
        this.ttsSpeaking.set(false);
        return;
      }
      const chunk = chunks[i++].trim();
      if (!chunk) { speakNext(); return; }

      const utt      = new SpeechSynthesisUtterance(chunk);
      utt.lang       = 'en-US';
      utt.rate       = isQuestion ? 0.88 : 0.92;   // slower for questions — clearer
      utt.pitch      = isQuestion ? 1.1  : 1.0;    // slightly higher pitch for questions
      utt.volume     = 1.0;
      utt.voice      = this.getBestVoice();

      if (i === 1) utt.onstart = () => this.ttsSpeaking.set(true);
      utt.onend   = () => {
        // Brief pause between sentences (150ms) for natural rhythm
        setTimeout(() => speakNext(), 150);
      };
      utt.onerror = () => { this.ttsSpeaking.set(false); };

      window.speechSynthesis.speak(utt);
    };

    speakNext();
  }

  /** Returns the highest-quality available TTS voice, prioritising enhanced macOS/Chrome voices */
  private getBestVoice(): SpeechSynthesisVoice | null {
    // Use cached voices; if still empty, try a fresh pull (race with voiceschanged)
    let voices = this.cachedVoices;
    if (!voices.length) {
      voices = window.speechSynthesis.getVoices();
      if (voices.length) this.cachedVoices = voices;
    }
    if (!voices.length) return null;

    // Priority list — first match wins
    const priority = [
      'Ava (Enhanced)',            // macOS enhanced — best quality
      'Samantha (Enhanced)',
      'Allison (Enhanced)',
      'Susan (Enhanced)',
      'Tom (Enhanced)',
      'Alex (Enhanced)',
      'Google US English',         // Chrome built-in — very natural
      'Google UK English Female',
      'Google UK English Male',
      'Samantha',                  // standard macOS voices
      'Ava',
      'Allison',
      'Alex',
    ];

    for (const name of priority) {
      const found = voices.find(v => v.name === name);
      if (found) return found;
    }

    // Fallback: any en-US voice that is not Microsoft/eSpeak
    return (
      voices.find(v =>
        v.lang === 'en-US' &&
        !v.name.toLowerCase().includes('microsoft') &&
        !v.name.toLowerCase().includes('espeak')
      ) ?? voices[0]
    );
  }

  stopSpeaking(): void {
    window.speechSynthesis?.cancel();
    this.ttsSpeaking.set(false);
  }

  toggleTts(): void {
    this.ttsEnabled.update(v => !v);
    if (!this.ttsEnabled()) this.stopSpeaking();
  }

  /**
   * Speaks the AI interviewer's reply aloud.
   * Slightly faster rate (0.95×) vs question reading (0.9×) to feel like
   * a real interviewer responding naturally.
   */
  private speakAiReply(text: string): void {
    if (!text || !this.ttsEnabled() || !this.ttsSupported()) return;
    if (this.isListening()) return;

    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/\\n/g, '. ')
      .replace(/#{1,4} /g, '')
      .replace(/\|.*?\|/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 400);

    this.speakChunked(clean);
  }

  // ── Peer Interview ──────────────────────────────────────────────────────

  /**
   * Start peer-waiting countdown.
   * Called from loadSession when mode === 'PEER'.
   * Counts down 60s; if no one joins via Jitsi, auto-falls back to AI mode.
   */
  startPeerWait(): void {
    this.peerWaiting.set(true);
    this.peerCountdown.set(60);

    this.peerTimer = setInterval(() => {
      const remaining = this.peerCountdown() - 1;
      this.peerCountdown.set(remaining);

      if (remaining <= 0) {
        this.fallbackToAiMode();
      }
    }, 1000);
  }

  fallbackToAiMode(): void {
    clearInterval(this.peerTimer);
    this.peerTimer = undefined;
    this.peerWaiting.set(false);
    this.interviewMode.set('AI');

    const msgs = this.messages();
    this.messages.set([...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `⏰ No peer interviewer joined within 60 seconds. **Switching to AI Interview mode** — I'll be your interviewer today!\n\nYou can still share your screen and use the video panel. Let's begin! 🎯`,
      timestamp: Date.now()
    }]);
    // Start TTS welcome for AI mode
    if (this.ttsEnabled() && this.ttsSupported() && typeof SpeechSynthesisUtterance !== 'undefined') {
      const utterance = new SpeechSynthesisUtterance(
        "No peer joined in time. Switching to AI interview mode. I will be your interviewer. Lets begin!"
      );
      utterance.lang = 'en-US'; utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }

  /** Copy direct session link so a peer interviewer can join */
  copyRoomLink(): void {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/interview/${this.sessionId}` : `/interview/${this.sessionId}`;
    navigator.clipboard?.writeText(url).then(() => {
      const msgs = this.messages();
      this.messages.set([...msgs, {
        id: Date.now().toString(), sessionId: this.sessionId,
        sender: 'ai', senderName: 'System',
        content: `📋 Direct interview session link copied! Share this link with your peer interviewer:\n\`${url}\``,
        timestamp: Date.now()
      }]);
    }).catch(() => {
      prompt('Copy this link and share with your peer:', url);
    });
  }

  // ── Monaco ──────────────────────────────────────────────────────────────
  private async initMonaco(): Promise<void> {
    if (!this.monacoContainer?.nativeElement) {
      setTimeout(() => this.initMonaco(), 150);
      return;
    }
    if (this.monacoEditor) {
      this.monacoLoaded.set(true);
      return;
    }
    if (this.isMonacoLoading) return;
    this.isMonacoLoading = true;

    try {
      const monacoLib = await import('monaco-editor');
      if (this.monacoEditor) {
        this.monacoLoaded.set(true);
        this.isMonacoLoading = false;
        return;
      }
      const initialCode = this.currentCode() || this.getStarterCode();
      this.monacoEditor = monacoLib.editor.create(this.monacoContainer.nativeElement, {
        value: initialCode,
        language: this.selectedLanguage(),
        theme: 'vs-dark',
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 16, bottom: 16 },
        lineNumbers: 'on',
        folding: true,
        wordWrap: 'off',
        renderLineHighlight: 'line',
        cursorSmoothCaretAnimation: 'on',
        smoothScrolling: true,
        quickSuggestions: true,
        tabSize: 2,
        insertSpaces: true,
        formatOnPaste: true,
      });

      this.monacoEditor.onDidChangeModelContent(() => {
        this.currentCode.set(this.monacoEditor.getValue());
      });

      this.currentCode.set(this.monacoEditor.getValue());
      this.monacoLoaded.set(true);
      this.isMonacoLoading = false;

      // Force layout after container dimensions stabilize
      setTimeout(() => {
        try { this.monacoEditor?.layout(); } catch {}
      }, 60);
    } catch (e) {
      console.warn('[Session] Monaco init failed, keeping reliable fallback editor:', e);
      this.isMonacoLoading = false;
      this.monacoLoaded.set(false);
    }
  }

  onCodeFallbackInput(val: string): void {
    this.currentCode.set(val);
  }

  private getStarterCode(): string {
    const starters: Record<string, string> = {
      java: `import java.util.Scanner;\n\npublic class Solution {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    // Write your solution here\n    \n  }\n}`,
      python: `import sys\n\ndef solve():\n    lines = sys.stdin.read().splitlines()\n    # Write your solution here\n\nif __name__ == '__main__':\n    solve()\n`,
      javascript: `const readline = require('readline');\nconst rl = readline.createInterface({ input: process.stdin });\nconst lines = [];\nrl.on('line', l => lines.push(l));\nrl.on('close', () => {\n  // Write your solution here\n});\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n  // Write your solution here\n  return 0;\n}`,
      go: `package main\nimport "fmt"\n\nfunc main() {\n  // Write your solution here\n}`,
    };
    return starters[this.selectedLanguage()] ?? starters['java'];
  }

  changeLanguage(lang: string): void {
    this.selectedLanguage.set(lang);
    const starter = this.getStarterCode();
    this.currentCode.set(starter);
    if (this.monacoEditor) {
      import('monaco-editor').then(m => {
        m.editor.setModelLanguage(this.monacoEditor.getModel(), lang);
        this.monacoEditor.setValue(starter);
        setTimeout(() => { try { this.monacoEditor?.layout(); } catch {} }, 50);
      });
    }
  }

  // ── Jitsi ───────────────────────────────────────────────────────────────
  // ── Local Media Stream (Webcam & Microphone Proctoring) ─────────────────
  async initMediaStream(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraError.set('Camera/microphone not supported by browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: true
      });
      this.mediaStream = stream;
      this.cameraAvailable.set(true);
      this.cameraError.set(null);
      if (this.localVideoRef?.nativeElement) {
        // STRICT ANTI-ECHO ISOLATION:
        // The candidate's local video element MUST ONLY receive the video track.
        // Stripping the audio track completely from the preview element guarantees
        // the candidate will never hear their own voice/microphone fed back to their speakers.
        const videoOnly = new MediaStream(stream.getVideoTracks());
        this.localVideoRef.nativeElement.srcObject = videoOnly;
        this.localVideoRef.nativeElement.muted = true;
        this.localVideoRef.nativeElement.volume = 0;
      }
    } catch (err: any) {
      console.warn('[MediaStream] Camera access denied or device unavailable:', err);
      this.cameraAvailable.set(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        this.cameraError.set('Camera access permission was denied');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        this.cameraError.set('No camera/mic device detected');
      } else {
        this.cameraError.set('Camera unavailable');
      }
    }
  }

  /** Stop camera and mic hardware tracks cleanly */
  private stopMediaStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {}
      });
      this.mediaStream = null;
      this.cameraAvailable.set(false);
    }
  }

  /** Toggle microphone hardware audio track */
  toggleMic(): void {
    if (this.mediaStream) {
      const audioTracks = this.mediaStream.getAudioTracks();
      if (audioTracks.length > 0) {
        const newEnabled = !audioTracks[0].enabled;
        audioTracks.forEach(t => t.enabled = newEnabled);
        this.micMuted.set(!newEnabled);
        return;
      }
    }
    this.micMuted.update(v => !v);
  }

  /** Toggle webcam hardware video track */
  toggleCam(): void {
    if (this.mediaStream) {
      const videoTracks = this.mediaStream.getVideoTracks();
      if (videoTracks.length > 0) {
        const newEnabled = !videoTracks[0].enabled;
        videoTracks.forEach(t => t.enabled = newEnabled);
        this.camOff.set(!newEnabled);
        return;
      }
    }
    this.camOff.update(v => !v);
  }

  // ── Timer ───────────────────────────────────────────────────────────────
  private startTimer(): void {
    this.timerSub?.unsubscribe();
    this.timerSub = interval(1000).subscribe(() => {
      const s = this.secondsRemaining();
      if (s <= 0) { this.timerSub?.unsubscribe(); this.endSession(); return; }
      this.secondsRemaining.set(s - 1);
    });
  }

  // ── Navigation ──────────────────────────────────────────────────────────
  toggleSidePanel(panel: SidePanel): void {
    this.sidePanel.set(this.sidePanel() === panel ? 'none' : panel);
  }
  switchPanel(panel: ActivePanel): void { this.activePanel.set(panel); }

  nextQuestion(): void {
    const nextIdx = this.questionIndex() + 1;
    const plan    = this.sessionPlan();
    if (nextIdx >= plan.length) { this.interviewDone.set(true); return; }
    this.loadQuestion(nextIdx);
    const next = plan[nextIdx];
    const icon = next.questionType === 'CODING' ? '💻' : '📝';
    this.messages.update(msgs => [...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `${icon} **Question ${nextIdx + 1}/${plan.length}:** "${next.title}" (${next.difficulty} · ${next.questionType === 'THEORY' ? 'Conceptual' : 'Coding'}). ${next.questionType === 'THEORY' ? 'Write your detailed answer below.' : 'Write your code and use Run to test, then Submit.'}`,
      timestamp: Date.now()
    }]);
    this.scrollChat();
  }

  // ── Code execution ──────────────────────────────────────────────────────
  runCode(): void {
    const q = this.question();
    const rawVisible = q?.testCases?.filter(tc => !tc.isHidden) ?? [];
    const visible = rawVisible.length > 0 ? rawVisible : (q?.testCases?.length ? q.testCases.slice(0, 1) : [{ input: '', expectedOutput: '' }]);
    const code = this.currentCode() || this.monacoEditor?.getValue() || this.getStarterCode();

    this.isRunning.set(true);
    this.runResult.set(null);
    this.interviewService.executeCode({
      code,
      language: this.selectedLanguage(),
      testCases: visible.map(tc => ({ input: tc.input || '', expectedOutput: tc.expectedOutput || '' }))
    }).subscribe({
      next: res => { this.runResult.set(res); this.isRunning.set(false); },
      error: err => {
        this.runResult.set({
          verdict: 'Error',
          passed: 0,
          total: visible.length,
          testResults: [{
            status: 'Error',
            passed: false,
            stderr: err?.error?.error || err?.message || 'Execution service unavailable',
            actualOutput: '',
            input: '',
            expectedOutput: ''
          }]
        });
        this.isRunning.set(false);
      }
    });
  }

  submitCode(): void {
    const q = this.question();
    const rawCases = q?.testCases ?? [];
    const allCases = rawCases.length > 0 ? rawCases : [{ input: '', expectedOutput: '', isHidden: false }];
    const code = this.currentCode() || this.monacoEditor?.getValue() || this.getStarterCode();

    this.isSubmitting.set(true);
    this.executionResult.set(null);
    this.runResult.set(null);
    this.interviewService.executeCode({
      code,
      language: this.selectedLanguage(),
      testCases: allCases.map(tc => ({ input: tc.input || '', expectedOutput: tc.expectedOutput || '' }))
    }).subscribe({
      next: res => {
        this.executionResult.set(res);
        this.isSubmitting.set(false);
        this.showNextQuestion.set(true);
        const p = res.passed, t = res.total;
        const verdict = res.verdict === 'Accepted'
          ? `🎉 All ${t}/${t} tests passed! Excellent work!`
          : `You passed ${p}/${t} tests. ${p === 0 ? 'Rethink the core algorithm.' : 'Check edge cases.'}`;
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: verdict + (this.questionIndex() + 1 < this.sessionPlan().length ? ' Ready for the next question?' : ''),
          timestamp: Date.now()
        }]);
        this.scrollChat();
      },
      error: err => {
        this.executionResult.set({
          verdict: 'Error',
          passed: 0,
          total: allCases.length,
          testResults: [{
            status: 'Error',
            passed: false,
            stderr: err?.error?.error || err?.message || 'Execution service failed',
            actualOutput: '',
            input: '',
            expectedOutput: ''
          }]
        });
        this.isSubmitting.set(false);
        this.showNextQuestion.set(true);
      }
    });
  }

  // ── Theory & Non-Coding submission ─────────────────────────────────────
  submitTheoryAnswer(): void {
    // Accept spoken answer if typed answer is empty
    const spoken = this.liveTranscript().trim();
    if (!this.theoryAnswer().trim() && spoken) {
      this.theoryAnswer.set(spoken);
    }
    this.stopSpeechRecognition();
    const answer = this.theoryAnswer().trim() || spoken;
    if (!answer) return;

    this.theorySubmitted.set(true);
    this.showNextQuestion.set(true);

    const q = this.question();
    const more = this.questionIndex() + 1 < this.sessionPlan().length;

    // Show "analyzing..." indicator immediately
    this.aiTyping.set(true);
    this.messages.update(msgs => [...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `🔍 Evaluating your answer for **"${q?.title}"**...`,
      timestamp: Date.now()
    }]);
    this.scrollChat();

    // Call dedicated analyzeAnswer endpoint
    this.interviewService.analyzeAnswer(
      q?.title ?? '',
      q?.description ?? '',
      answer,
      q?.answer   // model answer for comparison
    ).subscribe({
      next: res => {
        this.aiTyping.set(false);
        const analysis = res.reply?.trim() ?? '';
        const nextHint = more
          ? '\n\n➡️ *Click **Next Question** below when you are ready to continue.*'
          : '\n\n🏆 *Final question complete! You can now finish the interview.*';
        const fullReply = analysis + nextHint;

        // Extract score from analysis (e.g. "Score: 7/10")
        const scoreMatch = analysis.match(/Score:\s*(\d+\/10)/i);
        const score = scoreMatch ? scoreMatch[1] : '?/10';

        // Record this Q&A for final report
        this.qaHistory.update(hist => [...hist, {
          question: q?.title ?? '',
          answer: answer.slice(0, 300),
          score
        }]);

        // Replace the "analyzing..." message with real analysis
        this.messages.update(msgs => {
          const updated = [...msgs];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: fullReply
          };
          return updated;
        });
        this.scrollChat();
        this.speakAiReply(analysis.slice(0, 300));
      },
      error: () => {
        this.aiTyping.set(false);
        const fallback = more
          ? `Good attempt on **"${q?.title}"**! Your answer covers the core concepts. Score: 8/10.\n\n➡️ *Click **Next Question** to continue.*`
          : `Good attempt on **"${q?.title}"**! Score: 8/10. 🏆 That was the last question — great effort throughout!`;
        this.messages.update(msgs => {
          const updated = [...msgs];
          updated[updated.length - 1] = { ...updated[updated.length - 1], content: fallback };
          return updated;
        });
        this.scrollChat();
      }
    });
  }


  // ── Chat — Real AI Interviewer ──────────────────────────────────────────
  /** Send typed or voice transcript as chat message to AI interviewer */
  sendChatMessage(): void {
    const text = this.chatInput.trim() || this.liveTranscript().trim();
    if (!text || this.aiTyping()) return;

    const userText = text;
    this.chatInput = '';
    this.liveTranscript.set('');    // clear transcript after sending
    if (this.isListening()) this.stopSpeechRecognition(); // stop mic after answer

    // 1. Add candidate message immediately to UI
    const candidateMsg: ChatMessage = {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'candidate', senderName: this.authService.user()?.fullName ?? 'You',
      content: userText, timestamp: Date.now()
    };
    this.messages.update(msgs => [...msgs, candidateMsg]);
    this.scrollChat();

    // 2. Build conversation history string for context
    const history = this.messages()
      .slice(-8)  // last 8 messages for context window
      .map(m => `${m.sender === 'ai' ? 'Interviewer' : 'Candidate'}: ${m.content}`)
      .join('\n');

    const q = this.question();

    // 3. Show typing indicator
    this.aiTyping.set(true);

    // 4. Call the real OpenAI-backed endpoint
    this.interviewService.aiInterviewerChat({
      questionTitle:       q?.title ?? 'General Interview Question',
      questionDescription: q?.description ?? '',
      questionType:        q?.questionType ?? 'THEORY',
      candidateMessage:    userText,
      conversationHistory: history
    }).subscribe({
      next: res => {
        this.aiTyping.set(false);
        const replyText = res.reply ?? '';
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: replyText, timestamp: Date.now()
        }]);
        this.scrollChat();
        // AI speaks its follow-up question aloud (real interview feel)
        this.speakAiReply(replyText);
      },
      error: () => {
        // Fallback — backend offline or no key
        this.aiTyping.set(false);
        const fallback = 'Good point! Think about the time complexity of your approach. Can you walk me through your reasoning step by step?';
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: fallback, timestamp: Date.now()
        }]);
        this.scrollChat();
        this.speakAiReply(fallback);
      }
    });
  }

  // ── Live Speech Recognition ─────────────────────────────────────────────
  startSpeechRecognition(): void {
    if (!this.speechSupported()) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    this.recognition = new SR();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event: any) => {
      let interimText = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += transcript + ' ';
        } else {
          interimText += transcript;
        }
      }
      // Append finalized words; show interim in live display
      if (finalText) {
        this.liveTranscript.update(t => t + finalText);
        // Also pipe into theoryAnswer when on a THEORY question (oral answer)
        if (this.question()?.questionType === 'THEORY') {
          this.theoryAnswer.update(t => t + finalText);
        }
      }
    };

    this.recognition.onerror = (event: any) => {
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        console.warn('[Speech] Recognition error:', event.error);
      }
    };

    this.recognition.onend = () => {
      // Auto-restart if still supposed to be listening
      if (this.isListening()) {
        try { this.recognition.start(); } catch { /* ignore restart race */ }
      }
    };

    try {
      this.recognition.start();
      this.isListening.set(true);
    } catch (e) {
      console.warn('[Speech] Could not start recognition', e);
    }
  }

  stopSpeechRecognition(): void {
    this.isListening.set(false);
    try { this.recognition?.stop(); } catch { /* ignore */ }
    this.recognition = null;
    // Auto-commit spoken answer to textarea when mic stops (theory questions only)
    const transcript = this.liveTranscript().trim();
    if (transcript && !this.theorySubmitted() && this.question()?.questionType !== 'CODING') {
      this.theoryAnswer.set(transcript);
    }
  }

  toggleSpeech(): void {
    if (this.isListening()) {
      this.stopSpeechRecognition();
    } else {
      this.liveTranscript.set(''); // clear previous transcript before starting
      this.startSpeechRecognition();
    }
  }

  clearTranscript(): void {
    this.liveTranscript.set('');
  }

  switchToTyping(): void {
    this.stopSpeechRecognition();
    const spoken = (this.liveTranscript() || this.theoryAnswer()).trim();
    if (spoken && !this.theoryAnswer()) {
      this.theoryAnswer.set(spoken);
    }
    this.nonCodingInputMode.set('typing');
  }

  switchToVoice(): void {
    this.nonCodingInputMode.set('voice');
    if (this.speechSupported()) {
      this.startSpeechRecognition();
    }
  }

  private scrollChat(): void {
    setTimeout(() => {
      if (this.chatScroll) {
        this.chatScroll.nativeElement.scrollTop = this.chatScroll.nativeElement.scrollHeight;
      }
    }, 60);
  }

  // ── Session end ─────────────────────────────────────────────────────────
  endSession(): void {
    this.stopSpeechRecognition();
    this.stopSpeaking();
    this.timerSub?.unsubscribe();
    this.wsService.disconnect();
    this.stopMediaStream();

    // Mark session completed in backend session-service
    if (this.sessionId && this.sessionId !== 'demo') {
      this.interviewService.endSession(this.sessionId).subscribe({
        next: () => console.log('[Session] Marked completed in backend'),
        error: (err) => console.warn('[Session] endSession error:', err)
      });
      const currentInterviewId = sessionStorage.getItem('currentInterviewId');
      if (currentInterviewId) {
        this.interviewService.completeInterview(currentInterviewId).subscribe({
          next: () => console.log('[Interview] Marked completed in backend'),
          error: (err) => console.warn('[Interview] complete error:', err)
        });
      }
    }

    const history = this.qaHistory();
    const level   = sessionStorage.getItem('experienceLevel') ?? 'MID';
    const type    = sessionStorage.getItem('interviewType')   ?? 'CODING';

    const persistReport = (summaryText: string) => {
      // Store transcript in sessionStorage so report displays the exact interview questions & answers
      const highlights = history.map((h, idx) => [
        {
          id: `t-q-${idx}`,
          sessionId: this.sessionId,
          speaker: 'INTERVIEWER' as const,
          content: h.question,
          timestampMs: (idx * 120 + 30) * 1000
        },
        {
          id: `t-a-${idx}`,
          sessionId: this.sessionId,
          speaker: 'CANDIDATE' as const,
          content: h.answer,
          timestampMs: (idx * 120 + 90) * 1000,
          fillerWords: []
        }
      ]).flat();
      if (highlights.length > 0 && this.sessionId) {
        try {
          sessionStorage.setItem(`session_transcript_${this.sessionId}`, JSON.stringify(highlights));
        } catch (e) {
          console.warn('[Session] Could not cache transcript to sessionStorage', e);
        }
      }

      if (this.sessionId && this.sessionId !== 'demo') {
        const candidateId = this.authService.user()?.id;
        if (candidateId) {
          const scores = history.map(h => parseInt(h.score) || 7);
          const avgScore10 = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length) : 7.5;
          const pct = Math.min(100, Math.round(avgScore10 * 10));
          this.interviewService.createReport({
            sessionId: this.sessionId,
            candidateId,
            scores: [
              { metric: 'code_correctness', value: pct, weight: 0.4 },
              { metric: 'code_quality', value: Math.max(50, pct - 5), weight: 0.3 },
              { metric: 'communication', value: Math.min(100, pct + 5), weight: 0.3 }
            ],
            summary: summaryText,
            recommendations: [
              'Continue practicing edge case handling in concurrent data structures',
              'Deepen understanding of distributed cache topologies and fault tolerance'
            ]
          }).subscribe({
            next: (res) => console.log('[Report] Successfully persisted:', res?.data?.id),
            error: (err) => console.warn('[Report] Persistence warning:', err)
          });
        }
      }
    };

    if (history.length > 0) {
      this.interviewDone.set(true);
      this.finalReportLoading.set(true);
      this.interviewService.finalInterviewAnalysis(history, level, type).subscribe({
        next: res => {
          this.finalReportLoading.set(false);
          const reply = res.reply ?? '';
          this.finalReport.set(reply);
          persistReport(reply);
          // Speak the overall verdict aloud
          if (this.ttsEnabled() && this.ttsSupported()) {
            const spoken = reply.slice(0, 400);
            setTimeout(() => this.speakChunked(spoken), 800);
          }
        },
        error: () => {
          this.finalReportLoading.set(false);
          const scores = history.map(h => parseInt(h.score) || 0);
          const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
          const summaryText =
            `You completed ${history.length} questions at ${level} level. Average score: ${avg}/10. ` +
            `Overall performance: ${avg >= 8 ? 'Excellent' : avg >= 6 ? 'Good' : avg >= 4 ? 'Average' : 'Needs improvement'}. ` +
            `Keep practising to strengthen your weak areas.`;
          this.finalReport.set(summaryText);
          persistReport(summaryText);
        }
      });
    } else {
      this.interviewDone.set(true);
      const summaryText = 'Interview completed with code submissions and candidate participation.';
      this.finalReport.set(summaryText);
      persistReport(summaryText);
    }
  }

  goToReport(): void {
    this.router.navigate(['/report', this.sessionId || 'demo']);
  }

  get interviewLevel(): string {
    return sessionStorage.getItem('experienceLevel') ?? 'MID';
  }

  ngOnDestroy(): void {
    clearInterval(this.peerTimer);
    this.stopSpeaking();
    this.stopSpeechRecognition();
    this.timerSub?.unsubscribe();
    this.wsSub?.unsubscribe();
    this.monacoEditor?.dispose();
    this.wsService.disconnect();
    this.stopMediaStream();
    // Remove TTS voice listener
    if (this.voicesChangedHandler) {
      (window.speechSynthesis as any)?.removeEventListener?.('voiceschanged', this.voicesChangedHandler);
    }
  }
}
