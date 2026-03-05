import { EditorAttributes } from '@onlook/models/constants';
import type { DomElement } from '@onlook/models/element';
import { publishEditText } from '../events/publish';
import { getDomElement, restoreElementStyle } from './helpers';
import { elementFromDomId } from '/common/helpers';

export function editTextByDomId(domId: string, content: string): DomElement | null {
    const el: HTMLElement | null = elementFromDomId(domId);
    if (!el) {
        return null;
    }
    updateTextContent(el, content);
    return getDomElement(el, true);
}

export function startEditingText(domId: string): {
    originalContent: string;
} | null {
    const el = elementFromDomId(domId);
    if (!el) {
        console.warn('Start editing text failed. No element for selector:', domId);
        return null;
    }

    const childNodes = Array.from(el.childNodes).filter(
        (node) => node.nodeType !== Node.COMMENT_NODE,
    );

    let targetEl: HTMLElement | null = null;
    if (childNodes.length === 0) {
        targetEl = el as HTMLElement;
    } else if (childNodes.length === 1 && el.childNodes[0].nodeType === Node.TEXT_NODE) {
        targetEl = el as HTMLElement;
    } else {
        // Element has complex children (e.g. GSAP SplitText spans).
        // Collapse them to plain text so we can edit as a single node.
        const collapsed = el.textContent || '';
        el.textContent = collapsed;
        targetEl = el as HTMLElement;
    }
    const originalContent = el.textContent || '';
    prepareElementForEditing(targetEl);

    return { originalContent };
}

export function editText(domId: string, content: string): DomElement | null {
    const el = elementFromDomId(domId);
    if (!el) {
        console.warn('Edit text failed. No element for selector:', domId);
        return null;
    }
    prepareElementForEditing(el);
    updateTextContent(el, content);
    return getDomElement(el, true);
}

export function stopEditingText(domId: string): { newContent: string; domEl: DomElement } | null {
    const el = elementFromDomId(domId);
    if (!el) {
        console.warn('Stop editing text failed. No element for selector:', domId);
        return null;
    }
    cleanUpElementAfterEditing(el);
    publishEditText(getDomElement(el, true));
    return { newContent: el.textContent || '', domEl: getDomElement(el, true) };
}

function prepareElementForEditing(el: HTMLElement) {
    // Setting DATA_ONLOOK_EDITING_TEXT triggers the CSS rule injected by cssManager:
    //   [data-onlook-editing-text="true"] { opacity: 0 }
    // This hides the original element so the ProseMirror overlay is the only visible text.
    // We never touch el.style.color so style-panel color changes are never affected.
    el.setAttribute(EditorAttributes.DATA_ONLOOK_EDITING_TEXT, 'true');
}

function cleanUpElementAfterEditing(el: HTMLElement) {
    restoreElementStyle(el);
    removeEditingAttributes(el);
    // Removing DATA_ONLOOK_EDITING_TEXT automatically lifts the opacity:0 CSS rule.
}

function removeEditingAttributes(el: HTMLElement) {
    el.removeAttribute(EditorAttributes.DATA_ONLOOK_EDITING_TEXT);
}

function updateTextContent(el: HTMLElement, content: string): void {
    el.textContent = content;
}
