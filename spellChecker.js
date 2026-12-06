const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const CONSONANTS = new Set(
    'bcdfghjklmnpqrstvwxyz'.split('')
);

let dictionary = [];

function calculatePenalty(word1, word2) {
    const n = word1.length;
    const m = word2.length;

    const dp = Array.from({ length: n + 1 }, () =>
        Array(m + 1).fill(0)
    );

    // Each gap costs 2, so the borders are index * 2.
    for (let i = 0; i <= n; i++) dp[i][0] = i * 2;
    for (let j = 0; j <= m; j++) dp[0][j] = j * 2;

    for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
            // Same letter costs 0. Vowel/vowel or consonant/consonant costs 1.
            // A class mismatch costs 3, including letters outside those sets.
            const matchCost = 
                word1[i - 1] === word2[j - 1]
                ? 0
                : (VOWELS.has(word1[i - 1]) && VOWELS.has(word2[j - 1])) ||
                (CONSONANTS.has(word1[i - 1]) && CONSONANTS.has(word2[j - 1]))
                ? 1
                : 3;

            dp[i][j] = Math.min(
                dp[i - 1][j - 1] + matchCost,
                dp[i - 1][j] + 2,
                dp[i][j - 1] + 2
            );
        }
    }

    return dp[n][m];
}

function getSuggestions(inputWord) {
    const scores = dictionary.map((word) => ({
        word,
        penalty: calculatePenalty(inputWord, word),
    }));

    scores.sort((a, b) => a.penalty - b.penalty);
    return scores.slice(0, 10).map((entry) => entry.word);
}

function loadDictionary(filePath) {
    return fetch(filePath)
        .then((response) => {
            if (!response.ok) {
                throw new Error(`Failed to load dictionary: ${response.statusText}`);
            }
            return response.text();
        })
        .then((text) => {
            dictionary = text
                .split('\n')
                .map((line) => line.trim().toLowerCase())
                .filter((word) => word); // in case there are empty lines

            console.log('Dictionary loaded successfully');
            document.getElementById('checkButton').disabled = false;
        })
        .catch((error) => {
            console.error('Error loading dictionary:', error);
            const suggestionsList = document.getElementById('suggestionsList');
            suggestionsList.innerHTML = '';
            const li = document.createElement('li');
            li.textContent = 'Failed to load dictionary. Please try again.';
            suggestionsList.appendChild(li);
        });
}

function handleSpellCheck() {
    if (dictionary.length === 0) return;

    const inputWord = document.getElementById('wordInput').value.trim().toLowerCase();
    if (!inputWord) return;

    const suggestions = getSuggestions(inputWord);

    const suggestionsList = document.getElementById('suggestionsList');
    suggestionsList.innerHTML = '';

    suggestions.forEach((suggestion) => {
        const li = document.createElement('li');
        li.textContent = suggestion;
        suggestionsList.appendChild(li);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    loadDictionary('dictionary.txt');

    document.getElementById('checkButton').addEventListener('click', handleSpellCheck);

    // Enter runs the same check as the button.
    document.getElementById('wordInput').addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !document.getElementById('checkButton').disabled) {
            handleSpellCheck();
        }
    });
});
