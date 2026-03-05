import * as t from '@babel/types';
import { readCodeBlock } from '..';
import runManager from '../../run';
import { parseJsxCodeBlock } from '../helpers';

export function updateNodeTextContent(node: t.JSXElement, textContent: string): void {
    // JSX text nodes cannot contain raw `<`, `>`, `{`, or `}` characters – the
    // Babel printer would interpret them as JSX syntax and corrupt the file.
    // Wrap unsafe content in a string-literal expression container: {"text < here"}.
    const hasUnsafeChars = /[<>{}&]/.test(textContent);

    // Remove ALL existing text content nodes before inserting the replacement.
    // Only removing the first one left stale nodes behind, causing duplication.
    node.children = node.children.filter(
        (child) =>
            !t.isJSXText(child) &&
            !(t.isJSXExpressionContainer(child) && t.isStringLiteral(child.expression)),
    );

    if (hasUnsafeChars) {
        node.children.unshift(t.jsxExpressionContainer(t.stringLiteral(textContent)));
    } else {
        node.children.unshift(t.jsxText(textContent));
    }
}

export async function isChildTextEditable(oid: string): Promise<boolean | null> {
    const templateNode = runManager.getTemplateNode(oid);
    if (!templateNode) {
        console.error('Failed to get code block. No template node found.');
        return null;
    }
    const code = await readCodeBlock(templateNode, false);
    if (!code) {
        console.error('Failed to get code block. No code found.');
        return null;
    }
    const jsxElement = await parseJsxCodeBlock(code);
    if (!jsxElement) {
        console.error('Failed to parse code block. No AST found.');
        return null;
    }

    // Check if element is an img tag
    if (
        jsxElement.openingElement.name.type === 'JSXIdentifier' &&
        jsxElement.openingElement.name?.name?.toLowerCase() === 'img'
    ) {
        return false;
    }

    const children = jsxElement.children;

    // If no children, element is empty and can be edited
    if (children.length === 0) {
        return true;
    }

    // Check if ALL children are plain JSX text nodes OR expression containers that
    // wrap a string literal (produced by updateNodeTextContent for unsafe chars).
    return children.every(
        (child) =>
            t.isJSXText(child) ||
            (t.isJSXExpressionContainer(child) && t.isStringLiteral(child.expression)),
    );
}
