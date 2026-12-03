import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bold,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
} from 'lucide-react';
import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
} from '@ui-sdk/react/toolbar';
import { FileInput, FileInputTrigger } from '@ui-sdk/react/file-input';

const MAX_IMAGE_SIZE = 512 * 1024;
const ALLOWED_TAGS = new Set([
  'A',
  'B',
  'BR',
  'DIV',
  'EM',
  'FONT',
  'I',
  'IMG',
  'LI',
  'OL',
  'P',
  'S',
  'SPAN',
  'STRIKE',
  'STRONG',
  'U',
  'UL',
]);

function safeHref(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('/') || trimmed.startsWith('#') || trimmed.startsWith('?')
      ? trimmed
      : `https://${trimmed}`;

  try {
    const url = new URL(candidate, window.location.origin);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? candidate : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeDescriptionHtml(value: string): string {
  const parsed = new DOMParser().parseFromString(value, 'text/html');
  const output = document.createDocumentFragment();

  function copySafeNodes(source: ParentNode, target: Node) {
    for (const node of Array.from(source.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.appendChild(document.createTextNode(node.textContent ?? ''));
        continue;
      }
      if (!(node instanceof HTMLElement)) continue;

      const tag = node.tagName;
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH'].includes(tag)) {
        continue;
      }

      if (!ALLOWED_TAGS.has(tag)) {
        copySafeNodes(node, target);
        continue;
      }

      if (tag === 'IMG') {
        const src = node.getAttribute('src') ?? '';
        if (
          src.length > 720_000 ||
          !/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(src)
        ) {
          continue;
        }
      }

      const safe = document.createElement(tag.toLowerCase());
      if (tag === 'A') {
        const href = safeHref(node.getAttribute('href') ?? '');
        if (href) {
          safe.setAttribute('href', href);
          safe.setAttribute('target', '_blank');
          safe.setAttribute('rel', 'noopener noreferrer');
        }
      } else if (tag === 'IMG') {
        safe.setAttribute('src', node.getAttribute('src') ?? '');
        safe.setAttribute('alt', node.getAttribute('alt') ?? 'Inserted image');
        safe.setAttribute('style', 'max-width: 100%; height: auto');
      } else {
        const color = tag === 'FONT' ? node.getAttribute('color') : node.style.color;
        const styles: string[] = [];
        if (color && CSS.supports('color', color)) {
          if (tag === 'FONT') safe.setAttribute('color', color);
          else styles.push(`color: ${color}`);
        }
        if (styles.length > 0) safe.setAttribute('style', styles.join('; '));
      }

      target.appendChild(safe);
      if (tag !== 'IMG') copySafeNodes(node, safe);
    }
  }

  copySafeNodes(parsed.body, output);
  const container = document.createElement('div');
  container.appendChild(output);
  return container.innerHTML;
}

function isEditorEmpty(editor: HTMLElement): boolean {
  return !editor.textContent?.trim() && !editor.querySelector('img');
}

export function ActivityDescriptionEditor({
  value,
  legacyText,
  onValueChange,
}: {
  value?: string;
  legacyText?: string;
  onValueChange: (value: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedHtmlRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingValueRef = useRef('');
  const onValueChangeRef = useRef(onValueChange);
  const [textColor, setTextColor] = useState('#0a0a0a');
  const [message, setMessage] = useState('');

  useEffect(() => {
    onValueChangeRef.current = onValueChange;
  }, [onValueChange]);

  useEffect(
    () => () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        onValueChangeRef.current(pendingValueRef.current);
      }
    },
    [],
  );

  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    const currentValue = value ?? '';
    if (lastEmittedHtmlRef.current === currentValue) {
      lastEmittedHtmlRef.current = null;
      editor.dataset.empty = String(isEditorEmpty(editor));
      return;
    }

    const safeHtml = value ? sanitizeDescriptionHtml(value) : '';
    if (value) {
      editor.innerHTML = safeHtml;
    } else {
      editor.textContent = legacyText ?? '';
    }
    editor.dataset.empty = String(isEditorEmpty(editor));
  }, [legacyText, value]);

  function rememberSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;

    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }

  function restoreSelection() {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const selection = window.getSelection();
    if (!selection) return;
    const savedRange = savedRangeRef.current;
    if (savedRange && editor.contains(savedRange.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    } else {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  function saveContent() {
    const editor = editorRef.current;
    if (!editor) return;
    rememberSelection();
    const empty = isEditorEmpty(editor);
    const safeHtml = sanitizeDescriptionHtml(editor.innerHTML);
    const nextValue = empty ? '' : safeHtml;
    editor.dataset.empty = String(empty);
    setMessage('');
    pendingValueRef.current = nextValue;
    lastEmittedHtmlRef.current = nextValue;
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      onValueChangeRef.current(pendingValueRef.current);
    }, 300);
  }

  function runCommand(command: string, commandValue?: string) {
    restoreSelection();
    document.execCommand(command, false, commandValue);
    saveContent();
  }

  function insertNode(node: Node) {
    restoreSelection();
    const selection = window.getSelection();
    const editor = editorRef.current;
    if (!selection || !editor) return;

    const range = selection.rangeCount ? selection.getRangeAt(0) : document.createRange();
    if (!selection.rangeCount) {
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    range.deleteContents();
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    saveContent();
  }

  function insertLink() {
    rememberSelection();
    const rawHref = window.prompt('Enter a web address or email link');
    if (!rawHref) return;

    const href = safeHref(rawHref);
    if (!href) {
      setMessage('Enter a valid web address or email link.');
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    const selectedText = savedRangeRef.current?.toString().trim();
    anchor.textContent = selectedText || href;
    insertNode(anchor);
  }

  function insertImage(file: File) {
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
      setMessage('Choose a PNG, JPG, GIF, or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setMessage('Images must be 512 KB or smaller so they can be saved with this task board.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const image = document.createElement('img');
      image.src = reader.result;
      image.alt = file.name;
      image.style.maxWidth = '100%';
      image.style.height = 'auto';
      insertNode(image);
      setMessage('');
    };
    reader.onerror = () => setMessage('Could not read that image file.');
    reader.readAsDataURL(file);
  }

  const toolbarButtonClass =
    'inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-mm-border bg-white text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent';

  return (
    <div className="space-y-2">
      <Toolbar
        aria-label="Description formatting"
        className="flex w-full min-w-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-mm-border bg-mm-bg p-1"
      >
        <ToolbarButton
          aria-label="Bold"
          title="Bold"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => runCommand('bold')}
          className={toolbarButtonClass}
        >
          <Bold size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          aria-label="Italic"
          title="Italic"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => runCommand('italic')}
          className={toolbarButtonClass}
        >
          <Italic size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          aria-label="Strikethrough"
          title="Strikethrough"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => runCommand('strikeThrough')}
          className={toolbarButtonClass}
        >
          <Strikethrough size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarSeparator className="mx-1 h-5 w-px shrink-0 bg-mm-border" />
        <ToolbarButton
          aria-label="Choose text color"
          title="Text color"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            rememberSelection();
            colorInputRef.current?.click();
          }}
          className={toolbarButtonClass}
        >
          <span className="flex flex-col items-center gap-0.5" aria-hidden="true">
            <span className="text-xs font-bold leading-none">A</span>
            <span className="h-1 w-4 rounded-full" style={{ backgroundColor: textColor }} />
          </span>
        </ToolbarButton>
        <ToolbarButton
          aria-label="Insert link"
          title="Insert link"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={insertLink}
          className={toolbarButtonClass}
        >
          <Link2 size={16} aria-hidden="true" />
        </ToolbarButton>
        <FileInput
          className="contents"
          accept={['image/png', 'image/jpeg', 'image/gif', 'image/webp']}
          maxFiles={1}
          maxSize={MAX_IMAGE_SIZE}
          onValueChange={(files) => {
            const file = files[0];
            if (file) insertImage(file);
          }}
          onReject={() =>
            setMessage('Choose a PNG, JPG, GIF, or WebP image that is 512 KB or smaller.')
          }
        >
          <ToolbarButton
            render={<FileInputTrigger />}
            aria-label="Insert image"
            title="Insert image"
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={rememberSelection}
            className={toolbarButtonClass}
          >
            <ImagePlus size={16} aria-hidden="true" />
          </ToolbarButton>
        </FileInput>
        <ToolbarSeparator className="mx-1 h-5 w-px shrink-0 bg-mm-border" />
        <ToolbarButton
          aria-label="Bulleted list"
          title="Bulleted list"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => runCommand('insertUnorderedList')}
          className={toolbarButtonClass}
        >
          <List size={16} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          aria-label="Numbered list"
          title="Numbered list"
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => runCommand('insertOrderedList')}
          className={toolbarButtonClass}
        >
          <ListOrdered size={16} aria-hidden="true" />
        </ToolbarButton>
      </Toolbar>

      <input
        ref={colorInputRef}
        type="color"
        aria-label="Text color"
        value={textColor}
        onChange={(event) => {
          const color = event.currentTarget.value;
          setTextColor(color);
          runCommand('foreColor', color);
        }}
        className="sr-only"
        tabIndex={-1}
      />
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Optional description"
        aria-multiline="true"
        data-placeholder="Add a few details about this activity"
        onInput={saveContent}
        onMouseUp={rememberSelection}
        onKeyUp={rememberSelection}
        onBlur={rememberSelection}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) event.preventDefault();
        }}
        className="activity-description-editor min-h-20 max-h-64 w-full resize-y overflow-auto rounded-md border border-mm-border bg-white px-3 py-2 text-sm leading-5 text-mm-text caret-mm-text focus:outline-none focus:ring-2 focus:ring-mm-accent"
      />
      <p role="status" aria-live="polite" className="min-h-4 text-xs text-red-700">
        {message}
      </p>
    </div>
  );
}
