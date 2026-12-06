const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, 'spellChecker.js'), 'utf8');

function createHarness(fetchImpl) {
    const listeners = {};
    const elements = {
        wordInput: {
            value: '',
            listeners: {},
            addEventListener(type, fn) {
                this.listeners[type] = fn;
            },
        },
        checkButton: {
            disabled: true,
            listeners: {},
            addEventListener(type, fn) {
                this.listeners[type] = fn;
            },
        },
        suggestionsList: {
            children: [],
            set innerHTML(val) {
                if (val === '') this.children = [];
            },
            appendChild(child) {
                this.children.push(child);
            },
        },
    };

    const document = {
        addEventListener(type, fn) {
            listeners[type] = fn;
        },
        getElementById(id) {
            return elements[id];
        },
        createElement(tag) {
            return { tag, textContent: '' };
        },
    };

    const consoleErrors = [];
    const context = vm.createContext({
        document,
        fetch: fetchImpl,
        console: {
            log() {},
            error(...args) {
                consoleErrors.push(args);
            },
        },
        Set,
        Array,
        Math,
        Error,
        Promise,
    });

    vm.runInContext(SOURCE, context);
    return { context, elements, listeners, consoleErrors };
}

test('loadDictionary catches fetch rejections and shows an error in the UI', async () => {
    const { context, elements, consoleErrors } = createHarness(() =>
        Promise.reject(new Error('network down'))
    );

    await context.loadDictionary('dictionary.txt');

    assert.equal(elements.checkButton.disabled, true);
    assert.equal(consoleErrors.length, 1);
    assert.equal(elements.suggestionsList.children.length, 1);
    assert.match(elements.suggestionsList.children[0].textContent, /failed to load dictionary/i);
});

test('Enter key and handleSpellCheck do nothing before dictionary loads', () => {
    const { context, elements, listeners } = createHarness(() => new Promise(() => {}));
    listeners.DOMContentLoaded();

    elements.suggestionsList.children.push({ tag: 'li', textContent: 'existing' });
    elements.wordInput.value = 'apple';

    // Pressing Enter while button is disabled must not bypass or clear suggestions
    elements.wordInput.listeners.keydown({ key: 'Enter' });
    assert.equal(elements.suggestionsList.children.length, 1);
    assert.equal(elements.suggestionsList.children[0].textContent, 'existing');

    // Direct handleSpellCheck call with empty dictionary must also no-op
    context.handleSpellCheck();
    assert.equal(elements.suggestionsList.children.length, 1);
});

test('handleSpellCheck trims whitespace around input words', async () => {
    const { context, elements } = createHarness(() =>
        Promise.resolve({
            ok: true,
            text: () => Promise.resolve('apple\napply\nbanana\n'),
        })
    );

    await context.loadDictionary('dictionary.txt');
    assert.equal(elements.checkButton.disabled, false);

    elements.wordInput.value = '   APPLE   ';
    context.handleSpellCheck();

    assert.equal(elements.suggestionsList.children[0].textContent, 'apple');
    assert.equal(context.calculatePenalty('apple', 'apple'), 0);

    // Whitespace-only input should no-op and not clear previous results
    elements.wordInput.value = '   ';
    context.handleSpellCheck();
    assert.equal(elements.suggestionsList.children[0].textContent, 'apple');
});
