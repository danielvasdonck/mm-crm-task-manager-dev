import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Bold,
  ExternalLink,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Strikethrough,
  Trash2,
} from 'lucide-react';
import {
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
} from '@ui-sdk/react/toolbar';
import { FileInput, FileInputTrigger } from '@ui-sdk/react/file-input';
import { getDriveFilePreview } from '../../api/drive-preview';

const MAX_IMAGE_SIZE = 512 * 1024;
const MIN_IMAGE_WIDTH = 48;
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

type LinkPreviewKind =
  | 'google-docs'
  | 'google-sheets'
  | 'google-slides'
  | 'google-forms'
  | 'drive-file'
  | 'drive-folder'
  | 'web-link';

type DriveFileReference = { fileId: string; resourceKey?: string };

function getDriveFileReference(url: URL): DriveFileReference | undefined {
  const host = url.hostname.toLowerCase();
  if (host !== 'docs.google.com' && host !== 'drive.google.com') return undefined;

  const editorDocument = url.pathname.match(
    /^\/(?:document|spreadsheets|presentation|forms)\/(?:u\/\d+\/)?d\/([^/]+)/,
  );
  const driveFile = url.pathname.match(/^\/file\/d\/([^/]+)/);
  const driveFolder = url.pathname.match(/^\/drive\/(?:u\/\d+\/)?folders\/([^/]+)/);
  const fileId =
    editorDocument?.[1] ??
    driveFile?.[1] ??
    driveFolder?.[1] ??
    url.searchParams.get('id') ??
    undefined;
  if (!fileId) return undefined;

  const resourceKey =
    url.searchParams.get('resourcekey') ?? url.searchParams.get('resourceKey') ?? undefined;
  return { fileId, resourceKey: resourceKey || undefined };
}

function createLinkPreview(
  href: string,
  preferredTitle = '',
  titleSource?: 'custom' | 'generated',
): HTMLAnchorElement | undefined {
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return undefined;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return undefined;

  const host = url.hostname.replace(/^www\./i, '').toLowerCase();
  let kind: LinkPreviewKind = 'web-link';
  let provider = host || 'Web link';
  let fileType = 'Link';
  let thumbnail = 'LINK';
  let fallbackTitle = provider;

  if (host === 'docs.google.com') {
    if (url.pathname.startsWith('/document/')) {
      kind = 'google-docs';
      provider = 'Google Docs';
      fileType = 'Document';
      thumbnail = 'DOC';
      fallbackTitle = 'Google Docs document';
    } else if (url.pathname.startsWith('/spreadsheets/')) {
      kind = 'google-sheets';
      provider = 'Google Sheets';
      fileType = 'Spreadsheet';
      thumbnail = 'SHEET';
      fallbackTitle = 'Google Sheets spreadsheet';
    } else if (url.pathname.startsWith('/presentation/')) {
      kind = 'google-slides';
      provider = 'Google Slides';
      fileType = 'Presentation';
      thumbnail = 'SLIDES';
      fallbackTitle = 'Google Slides presentation';
    } else if (url.pathname.startsWith('/forms/')) {
      kind = 'google-forms';
      provider = 'Google Forms';
      fileType = 'Form';
      thumbnail = 'FORM';
      fallbackTitle = 'Google Form';
    }
  } else if (host === 'drive.google.com') {
    provider = 'Google Drive';
    if (url.pathname.includes('/folders/')) {
      kind = 'drive-folder';
      fileType = 'Folder';
      thumbnail = 'FOLDER';
      fallbackTitle = 'Google Drive folder';
    } else {
      kind = 'drive-file';
      fileType = 'Drive file';
      thumbnail = 'DRIVE';
      fallbackTitle = 'Google Drive file';
    }
  }

  const pathName = url.pathname.split('/').filter(Boolean).at(-1) ?? '';
  let decodedPathName = pathName;
  try {
    decodedPathName = decodeURIComponent(pathName);
  } catch {
    // Keep the escaped path segment when it is not valid encoded text.
  }
  const pathTitle = decodedPathName
    .replace(/\.[a-z\d]{1,8}$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (kind === 'web-link' && pathTitle && pathTitle.length < 80) fallbackTitle = pathTitle;
  const title = (preferredTitle.trim() && preferredTitle.trim() !== href
    ? preferredTitle.trim()
    : fallbackTitle
  ).slice(0, 180);
  const driveFile = getDriveFileReference(url);

  const preview = document.createElement('a');
  preview.href = href;
  preview.target = '_blank';
  preview.rel = 'noopener noreferrer';
  preview.setAttribute('data-link-preview', 'true');
  preview.setAttribute('data-preview-kind', kind);
  preview.setAttribute('data-preview-title', title);
  preview.setAttribute(
    'data-preview-title-source',
    titleSource ?? (preferredTitle.trim() && preferredTitle.trim() !== href ? 'custom' : 'generated'),
  );
  if (driveFile) {
    preview.setAttribute('data-drive-file-id', driveFile.fileId);
    if (driveFile.resourceKey) {
      preview.setAttribute('data-drive-resource-key', driveFile.resourceKey);
    }
  }
  preview.setAttribute('contenteditable', 'false');
  preview.setAttribute('aria-label', `${title}. ${provider} ${fileType}. Opens in a new tab.`);
  preview.title = 'Open link in a new tab';

  const thumbnailNode = document.createElement('span');
  thumbnailNode.className = 'activity-link-preview-thumbnail';
  thumbnailNode.setAttribute('aria-hidden', 'true');
  thumbnailNode.textContent = thumbnail;

  const details = document.createElement('span');
  details.className = 'activity-link-preview-details';

  const typeNode = document.createElement('span');
  typeNode.className = 'activity-link-preview-type';
  typeNode.textContent = `${provider} · ${fileType}`;

  const titleNode = document.createElement('span');
  titleNode.className = 'activity-link-preview-title';
  titleNode.setAttribute('data-link-preview-title', 'true');
  titleNode.textContent = title;

  const sourceNode = document.createElement('span');
  sourceNode.className = 'activity-link-preview-source';
  sourceNode.textContent = url.host + (kind === 'web-link' ? url.pathname : '');

  const openNode = document.createElement('span');
  openNode.className = 'activity-link-preview-open';
  openNode.setAttribute('aria-hidden', 'true');
  openNode.textContent = '↗';

  details.append(typeNode, titleNode, sourceNode);
  preview.append(thumbnailNode, details, openNode);
  return preview;
}

function loadDrivePreviewCards(editor: HTMLElement, onPreviewLoaded?: () => void) {
  const previews = Array.from(
    editor.querySelectorAll<HTMLAnchorElement>(
      'a[data-link-preview="true"][data-drive-file-id]',
    ),
  );

  for (const preview of previews) {
    if (preview.dataset.drivePreviewState) continue;
    const fileId = preview.dataset.driveFileId;
    if (!fileId) continue;

    preview.dataset.drivePreviewState = 'loading';
    getDriveFilePreview(fileId, preview.dataset.driveResourceKey)
      .then((file) => {
        if (!editor.contains(preview)) return;
        preview.dataset.drivePreviewState = 'loaded';

        const titleNode = preview.querySelector<HTMLElement>('[data-link-preview-title]');
        const title = file.name?.trim();
        if (title && preview.dataset.previewTitleSource !== 'custom' && titleNode) {
          titleNode.textContent = title;
          preview.dataset.previewTitle = title;
          preview.setAttribute(
            'aria-label',
            `${title}. Google Drive file. Opens in a new tab.`,
          );
        }

        const typeNode = preview.querySelector<HTMLElement>('.activity-link-preview-type');
        const sourceNode = preview.querySelector<HTMLElement>('.activity-link-preview-source');
        const thumbnailNode = preview.querySelector<HTMLElement>(
          '.activity-link-preview-thumbnail',
        );
        const filePresentation = getDriveFilePresentation(file.mimeType);
        preview.dataset.previewKind = filePresentation.kind;
        if (typeNode) typeNode.textContent = filePresentation.typeLabel;
        if (sourceNode) {
          const modified = file.modifiedTime ? new Date(file.modifiedTime) : undefined;
          const modifiedLabel =
            modified && Number.isFinite(modified.getTime())
              ? `Modified ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(modified)}`
              : '';
          sourceNode.textContent = file.description?.trim() || modifiedLabel || 'Google Drive';
          sourceNode.title = file.description?.trim() || sourceNode.textContent || '';
        }

        if (thumbnailNode && file.thumbnailDataUrl) {
          const image = document.createElement('img');
          image.src = file.thumbnailDataUrl;
          image.alt = '';
          image.dataset.linkPreviewImage = 'true';
          image.draggable = false;
          image.setAttribute('aria-hidden', 'true');
          thumbnailNode.replaceChildren(image);
        } else if (thumbnailNode) {
          thumbnailNode.textContent = filePresentation.thumbnail;
        }
        onPreviewLoaded?.();
      })
      .catch(() => {
        if (editor.contains(preview)) preview.dataset.drivePreviewState = 'unavailable';
      });
  }
}

function getDriveFilePresentation(mimeType: string | null) {
  switch (mimeType) {
    case 'application/vnd.google-apps.document':
      return { kind: 'google-docs', typeLabel: 'Google Docs · Document', thumbnail: 'DOC' };
    case 'application/vnd.google-apps.spreadsheet':
      return { kind: 'google-sheets', typeLabel: 'Google Sheets · Spreadsheet', thumbnail: 'SHEET' };
    case 'application/vnd.google-apps.presentation':
      return { kind: 'google-slides', typeLabel: 'Google Slides · Presentation', thumbnail: 'SLIDES' };
    case 'application/vnd.google-apps.form':
      return { kind: 'google-forms', typeLabel: 'Google Forms · Form', thumbnail: 'FORM' };
    case 'application/vnd.google-apps.folder':
      return { kind: 'drive-folder', typeLabel: 'Google Drive · Folder', thumbnail: 'FOLDER' };
    default:
      return { kind: 'drive-file', typeLabel: 'Google Drive · File', thumbnail: 'DRIVE' };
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
        if (href && node.getAttribute('data-link-preview') === 'true') {
          const title = node.querySelector('[data-link-preview-title]')?.textContent ?? node.textContent ?? '';
          const titleSource =
            node.getAttribute('data-preview-title-source') === 'custom' ? 'custom' : 'generated';
          const preview = createLinkPreview(href, title, titleSource);
          if (preview) {
            target.appendChild(preview);
            continue;
          }
        }
        if (href) {
          safe.setAttribute('href', href);
          safe.setAttribute('target', '_blank');
          safe.setAttribute('rel', 'noopener noreferrer');
        }
      } else if (tag === 'IMG') {
        safe.setAttribute('src', node.getAttribute('src') ?? '');
        safe.setAttribute('alt', node.getAttribute('alt') ?? 'Inserted image');
        const width = Number.parseFloat(node.getAttribute('width') ?? node.style.width);
        if (Number.isFinite(width) && width > 0 && width <= 10_000) {
          const roundedWidth = Math.round(width);
          safe.setAttribute('width', String(roundedWidth));
          safe.setAttribute(
            'style',
            `width: ${roundedWidth}px; max-width: 100%; height: auto`,
          );
        } else {
          safe.setAttribute('style', 'max-width: 100%; height: auto');
        }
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

type ImageSelectionRect = { top: number; left: number; width: number; height: number };
type ImageResizeCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

type ImageResizeSession = {
  image: HTMLImageElement;
  corner: ImageResizeCorner;
  pointerId: number;
  startX: number;
  startY: number;
  startWidth: number;
  maxWidth: number;
};

function caretRangeAtPoint(clientX: number, clientY: number): Range | null {
  const pointDocument = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (x: number, y: number) => {
      offsetNode: Node;
      offset: number;
    } | null;
  };

  if (pointDocument.caretRangeFromPoint) {
    return pointDocument.caretRangeFromPoint(clientX, clientY);
  }

  const position = pointDocument.caretPositionFromPoint?.(clientX, clientY);
  if (!position) return null;

  const range = document.createRange();
  range.setStart(position.offsetNode, position.offset);
  range.collapse(true);
  return range;
}

function imagePreviewUrl(source: string): { url: string; revoke: boolean } {
  if (!source.startsWith('data:')) return { url: source, revoke: false };

  const separator = source.indexOf(',');
  if (separator < 0) return { url: source, revoke: false };

  const metadata = source.slice(0, separator);
  const payload = source.slice(separator + 1);
  const mimeType = metadata.slice(5).split(';')[0] || 'application/octet-stream';
  let blob: Blob;

  if (metadata.toLowerCase().includes(';base64')) {
    const binary = atob(payload);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  } else {
    blob = new Blob([decodeURIComponent(payload)], { type: mimeType });
  }

  return { url: URL.createObjectURL(blob), revoke: true };
}

export function ActivityDescriptionEditor({
  value,
  legacyText,
  onValueChange,
  disabled = false,
}: {
  value?: string;
  legacyText?: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const selectedImageRef = useRef<HTMLImageElement | null>(null);
  const draggedImageRef = useRef<HTMLImageElement | null>(null);
  const resizeSessionRef = useRef<ImageResizeSession | null>(null);
  const lastEmittedHtmlRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pendingValueRef = useRef('');
  const onValueChangeRef = useRef(onValueChange);
  const [textColor, setTextColor] = useState('#0a0a0a');
  const [message, setMessage] = useState('');
  const [selectedImage, setSelectedImage] = useState<HTMLImageElement | null>(null);
  const [imageSelectionRect, setImageSelectionRect] = useState<ImageSelectionRect | null>(null);
  const [dropMarker, setDropMarker] = useState<{ top: number; left: number; height: number } | null>(null);

  function measureImage(image: HTMLImageElement) {
    const rect = image.getBoundingClientRect();
    setImageSelectionRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }

  function selectImage(image: HTMLImageElement) {
    const previousImage = selectedImageRef.current;
    if (previousImage && previousImage !== image) {
      previousImage.removeAttribute('data-selected-image');
    }
    image.draggable = true;
    image.title = 'Drag to move. Use the corner handle to resize.';
    image.setAttribute('data-selected-image', 'true');
    selectedImageRef.current = image;
    setSelectedImage(image);
    measureImage(image);
  }

  function deselectImage() {
    selectedImageRef.current?.removeAttribute('data-selected-image');
    selectedImageRef.current = null;
    setSelectedImage(null);
    setImageSelectionRect(null);
  }

  function deleteSelectedImage() {
    const image = selectedImageRef.current;
    if (!image) return;

    image.remove();
    deselectImage();
    saveContent();
  }

  function openSelectedImage() {
    const image = selectedImageRef.current;
    if (!image) return;

    const newTab = window.open('about:blank', '_blank');
    if (!newTab) {
      setMessage('Allow pop-ups to open the image in a new tab.');
      return;
    }

    try {
      const preview = imagePreviewUrl(image.currentSrc || image.src);
      newTab.opener = null;
      newTab.location.replace(preview.url);
      if (preview.revoke) {
        window.setTimeout(() => URL.revokeObjectURL(preview.url), 60_000);
      }
      setMessage('');
    } catch {
      newTab.close();
      setMessage('Could not open this image in a new tab.');
    }
  }

  function editorImageMaxWidth() {
    const editor = editorRef.current;
    if (!editor) return MIN_IMAGE_WIDTH;
    const style = window.getComputedStyle(editor);
    const horizontalPadding =
      Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
    return Math.max(MIN_IMAGE_WIDTH, editor.clientWidth - horizontalPadding);
  }

  function setImageWidth(image: HTMLImageElement, width: number, maxWidth: number) {
    const nextWidth = Math.round(Math.max(MIN_IMAGE_WIDTH, Math.min(maxWidth, width)));
    image.setAttribute('width', String(nextWidth));
    image.style.width = `${nextWidth}px`;
    image.style.maxWidth = '100%';
    image.style.height = 'auto';
    image.style.float = 'none';
    image.style.display = 'inline-block';
    image.style.verticalAlign = 'middle';
    measureImage(image);
  }

  function startImageResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const image = selectedImageRef.current;
    if (!image || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();
    const rect = image.getBoundingClientRect();
    const corner = event.currentTarget.dataset.resizeCorner as ImageResizeCorner;
    resizeSessionRef.current = {
      image,
      corner,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startWidth: rect.width,
      maxWidth: editorImageMaxWidth(),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function resizeImage(event: ReactPointerEvent<HTMLButtonElement>) {
    const session = resizeSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    event.preventDefault();
    const horizontalDirection = session.corner.endsWith('left') ? -1 : 1;
    const verticalDirection = session.corner.startsWith('top') ? -1 : 1;
    const change =
      ((event.clientX - session.startX) * horizontalDirection +
        (event.clientY - session.startY) * verticalDirection) /
      2;
    setImageWidth(session.image, session.startWidth + change, session.maxWidth);
  }

  function finishImageResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const session = resizeSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    resizeSessionRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    saveContent();
    measureImage(session.image);
  }

  function resizeImageWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const image = selectedImageRef.current;
    if (!image) return;
    const step = event.shiftKey ? 32 : 8;
    const direction = ['ArrowRight', 'ArrowDown'].includes(event.key)
      ? 1
      : ['ArrowLeft', 'ArrowUp'].includes(event.key)
        ? -1
        : 0;
    if (!direction) return;
    event.preventDefault();
    setImageWidth(
      image,
      image.getBoundingClientRect().width + step * direction,
      editorImageMaxWidth(),
    );
    saveContent();
  }

  function activateEditorImages(editor: HTMLElement) {
    editor.querySelectorAll('img:not([data-link-preview-image])').forEach((element) => {
      const image = element as HTMLImageElement;
      image.draggable = true;
    image.title = 'Drag to move. Drag a corner dot to resize.';
      image.style.float = 'none';
      image.style.display = 'inline-block';
      image.style.verticalAlign = 'middle';
    });
  }

  useEffect(() => {
    onValueChangeRef.current = onValueChange;
  }, [onValueChange]);

  useEffect(() => {
    function clearSelectionOnOutsidePointer(event: PointerEvent) {
      const selected = selectedImageRef.current;
      if (!selected) return;

      const target = event.target;
      if (target === selected) return;
      if (target instanceof Element && target.closest('[data-image-resize-control]')) return;

      selected.removeAttribute('data-selected-image');
      selectedImageRef.current = null;
      setSelectedImage(null);
      setImageSelectionRect(null);
    }

    document.addEventListener('pointerdown', clearSelectionOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', clearSelectionOnOutsidePointer);
  }, []);

  useEffect(() => {
    const image = selectedImage;
    if (!image) return;

    function updateSelectionRect() {
      const activeImage = selectedImageRef.current;
      if (!activeImage) return;
      if (!activeImage.isConnected) {
        activeImage.removeAttribute('data-selected-image');
        selectedImageRef.current = null;
        setSelectedImage(null);
        setImageSelectionRect(null);
        return;
      }
      const rect = activeImage.getBoundingClientRect();
      setImageSelectionRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    }

    const editor = editorRef.current;
    const observer = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(updateSelectionRect);
    observer?.observe(image);
    if (editor) observer?.observe(editor);
    window.addEventListener('resize', updateSelectionRect);
    window.addEventListener('scroll', updateSelectionRect, true);
    editor?.addEventListener('scroll', updateSelectionRect);
    updateSelectionRect();

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateSelectionRect);
      window.removeEventListener('scroll', updateSelectionRect, true);
      editor?.removeEventListener('scroll', updateSelectionRect);
    };
  }, [selectedImage]);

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
      activateEditorImages(editor);
      loadDrivePreviewCards(editor, saveContent);
      return;
    }

    const safeHtml = value ? sanitizeDescriptionHtml(value) : '';
    if (value) {
      editor.innerHTML = safeHtml;
    } else {
      editor.textContent = legacyText ?? '';
    }
    editor.dataset.empty = String(isEditorEmpty(editor));
    activateEditorImages(editor);
    loadDrivePreviewCards(editor, saveContent);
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
    loadDrivePreviewCards(editor, saveContent);
    activateEditorImages(editor);
    if (selectedImageRef.current && !editor.contains(selectedImageRef.current)) {
      deselectImage();
    }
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

  function pasteLinkPreview(event: ReactClipboardEvent<HTMLDivElement>) {
    const plainText = event.clipboardData.getData('text/plain').trim();
    const html = event.clipboardData.getData('text/html');
    let href: string | undefined;
    let title = '';

    if (html) {
      const pastedDocument = new DOMParser().parseFromString(html, 'text/html');
      const pastedLinks = Array.from(pastedDocument.body.querySelectorAll('a[href]'));
      if (pastedLinks.length === 1) {
        const pastedLink = pastedLinks[0];
        const candidateHref = safeHref(pastedLink.getAttribute('href') ?? '');
        const linkText = pastedLink.textContent?.trim() ?? '';
        const htmlText = pastedDocument.body.textContent?.trim() ?? '';
        if (
          candidateHref &&
          (!plainText ||
            plainText === linkText ||
            plainText === candidateHref ||
            plainText === htmlText)
        ) {
          href = candidateHref;
          title = linkText;
        }
      }
    }

    if (!href && plainText && !/\s/.test(plainText)) {
      const candidateHref = safeHref(plainText);
      if (candidateHref) {
        try {
          const url = new URL(candidateHref, window.location.origin);
          const looksLikeUrl =
            /^(?:https?:\/\/|www\.)/i.test(plainText) ||
            /^(?:localhost(?::\d+)?|(?:[a-z\d-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#].*)?$/i.test(
              plainText,
            );
          if (looksLikeUrl && ['http:', 'https:'].includes(url.protocol)) href = candidateHref;
        } catch {
          // Leave non-URL clipboard text to the editor's normal paste behavior.
        }
      }
    }

    if (!href) return;
    const preview = createLinkPreview(href, title);
    if (!preview) return;
    event.preventDefault();
    rememberSelection();
    insertNode(preview);
  }

  function startDraggingImage(event: ReactDragEvent<HTMLDivElement>) {
    const image = (event.target as HTMLElement).closest('img');
    if (!image || !event.currentTarget.contains(image)) return;
    if (image.closest('a[data-link-preview="true"]')) return;

    draggedImageRef.current = image;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', 'Move activity image');
    selectImage(image);
  }

  function imageDropRangeAtPointer(
    event: ReactDragEvent<HTMLDivElement>,
    editor: HTMLDivElement,
    movingImage: HTMLImageElement,
  ) {
    const range = caretRangeAtPoint(event.clientX, event.clientY);
    if (!range || !editor.contains(range.commonAncestorContainer)) return null;

    const startElement = range.startContainer instanceof Element
      ? range.startContainer
      : range.startContainer.parentElement;
    const targetImage = startElement?.closest('img');
    if (targetImage) {
      if (targetImage === movingImage) return null;
      const targetRect = targetImage.getBoundingClientRect();
      range.selectNode(targetImage);
      if (event.clientX < targetRect.left + targetRect.width / 2) {
        range.setStartBefore(targetImage);
      } else {
        range.setStartAfter(targetImage);
      }
      range.collapse(true);
    }
    return range;
  }

  function updateImageDropMarker(event: ReactDragEvent<HTMLDivElement>) {
    const image = draggedImageRef.current;
    const editor = editorRef.current;
    if (!image || !editor) return;

    event.preventDefault();
    const range = imageDropRangeAtPointer(event, editor, image);
    if (!range) return;

    event.dataTransfer.dropEffect = 'move';
    const rect = range.getBoundingClientRect();
    const fallbackTop = range.startContainer.parentElement?.getBoundingClientRect().top ?? event.clientY;
    setDropMarker({
      top: rect.top || fallbackTop,
      left: rect.left || event.clientX,
      height: Math.max(18, rect.height),
    });
  }

  function moveDraggedImage(event: ReactDragEvent<HTMLDivElement>) {
    const image = draggedImageRef.current;
    const editor = editorRef.current;
    if (!image || !editor) return;

    event.preventDefault();
    const range = imageDropRangeAtPointer(event, editor, image);
    if (!range) {
      draggedImageRef.current = null;
      setDropMarker(null);
      return;
    }

    range.collapse(true);
    range.insertNode(image);
    editor.focus();
    const selection = window.getSelection();
    if (selection) {
      range.setStartAfter(image);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    draggedImageRef.current = null;
    setDropMarker(null);
    selectImage(image);
    saveContent();
  }

  function endDraggingImage() {
    draggedImageRef.current = null;
    setDropMarker(null);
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

    const selectedText = savedRangeRef.current?.toString().trim();
    const preview = createLinkPreview(href, selectedText);
    if (preview) {
      insertNode(preview);
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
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
      image.style.float = 'none';
      image.style.display = 'inline-block';
      image.style.verticalAlign = 'middle';
      image.draggable = true;
      image.title = 'Drag to move. Drag a corner dot to resize.';
      insertNode(image);
      setMessage('');
    };
    reader.onerror = () => setMessage('Could not read that image file.');
    reader.readAsDataURL(file);
  }

  const toolbarButtonClass =
    'inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-mm-border bg-white text-mm-text transition-none hover:bg-mm-bg hover:text-mm-text focus-visible:bg-white focus-visible:text-mm-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-accent';
  const resizeCorners: {
    value: ImageResizeCorner;
    label: string;
    className: string;
  }[] = [
    { value: 'top-left', label: 'top left', className: 'activity-image-resize-top-left' },
    { value: 'top-right', label: 'top right', className: 'activity-image-resize-top-right' },
    { value: 'bottom-left', label: 'bottom left', className: 'activity-image-resize-bottom-left' },
    { value: 'bottom-right', label: 'bottom right', className: 'activity-image-resize-bottom-right' },
  ];
  const editorRect = editorRef.current?.getBoundingClientRect() ?? null;
  const editorContainerRect = editorRef.current?.parentElement?.getBoundingClientRect() ?? null;
  const imageActionBoundaryRect = editorRect;
  const imageActionPlacement = (() => {
    if (!imageSelectionRect || !imageActionBoundaryRect) return 'bottom';

    const imageRight = imageSelectionRect.left + imageSelectionRect.width;
    const widgetAndGapWidth = 42;
    if (imageActionBoundaryRect.right - imageRight >= widgetAndGapWidth) return 'right';
    if (imageSelectionRect.left - imageActionBoundaryRect.left >= widgetAndGapWidth) return 'left';
    return 'bottom';
  })();
  const moveHintPlacement =
    imageSelectionRect && editorRect &&
    imageSelectionRect.top < editorRect.top + 28 &&
    imageSelectionRect.top + imageSelectionRect.height + 24 <= editorRect.bottom
      ? 'below'
      : 'above';
  const resizeHandlePosition = (corner: ImageResizeCorner) => {
    if (!imageSelectionRect || !editorRect) return {};

    const handleRadius = 11;
    const imageRight = imageSelectionRect.left + imageSelectionRect.width;
    const imageBottom = imageSelectionRect.top + imageSelectionRect.height;
    const desiredCenterX = corner.endsWith('left') ? imageSelectionRect.left : imageRight;
    const desiredCenterY = corner.startsWith('top') ? imageSelectionRect.top : imageBottom;
    const centerX = Math.max(
      editorRect.left + handleRadius,
      Math.min(editorRect.right - handleRadius, desiredCenterX),
    );
    const centerY = Math.max(
      editorRect.top + handleRadius,
      Math.min(editorRect.bottom - handleRadius, desiredCenterY),
    );

    return {
      left: centerX - imageSelectionRect.left - handleRadius,
      top: centerY - imageSelectionRect.top - handleRadius,
    };
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-2">
      <Toolbar
        inert={disabled}
        aria-label="Description formatting"
        className="flex w-full min-w-0 shrink-0 flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-mm-border bg-mm-bg p-1"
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
        disabled={disabled}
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
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-label="Description"
        aria-multiline="true"
        data-placeholder="Add a few details about this activity"
        onInput={saveContent}
        onPaste={pasteLinkPreview}
        onMouseUp={rememberSelection}
        onKeyUp={rememberSelection}
        onBlur={rememberSelection}
        onDragStart={startDraggingImage}
        onDragOver={updateImageDropMarker}
        onDrop={moveDraggedImage}
        onDragEnd={endDraggingImage}
        onClick={(event) => {
          if (disabled) return;
          const target = event.target as HTMLElement;
          const image = target.closest('img');
          if (image && !image.closest('a[data-link-preview="true"]')) {
            event.preventDefault();
            selectImage(image);
            return;
          }

          deselectImage();
          const link = target.closest('a');
          if (!link) return;
          event.preventDefault();
          window.open(link.href, '_blank', 'noopener,noreferrer');
        }}
        className="activity-description-editor h-0 min-h-0 min-w-0 w-full flex-1 overflow-x-hidden overflow-y-auto rounded-md border border-mm-border bg-white px-3 py-2 text-sm leading-5 text-mm-text caret-mm-text focus:outline-none focus:ring-2 focus:ring-mm-accent"
      />
      {!disabled && editorRect && editorContainerRect && (selectedImage && imageSelectionRect || dropMarker) && (
        <div
          className="activity-image-selection-clip"
          style={{
            left: editorRect.left - editorContainerRect.left,
            top: editorRect.top - editorContainerRect.top,
            width: editorRect.width,
            height: editorRect.height,
          }}
        >
          {selectedImage && imageSelectionRect && (
            <div
              data-image-resize-control
              className="activity-image-selection-outline"
              style={{
                left: imageSelectionRect.left - editorRect.left,
                top: imageSelectionRect.top - editorRect.top,
                width: imageSelectionRect.width,
                height: imageSelectionRect.height,
              }}
              onClick={(event) => event.stopPropagation()}
            >
              <span className={`activity-image-move-hint activity-image-move-hint-${moveHintPlacement}`}>
                Drag to move · Drag a corner dot to resize
              </span>
              {resizeCorners.map((corner) => (
                <button
                  key={corner.value}
                  type="button"
                  aria-label={`Resize image from the ${corner.label} corner. Use arrow keys to change width.`}
                  title={`Drag the ${corner.label} dot to resize`}
                  data-image-resize-control
                  data-resize-corner={corner.value}
                  className={`activity-image-resize-handle ${corner.className}`}
                  style={resizeHandlePosition(corner.value)}
                  onPointerDown={startImageResize}
                  onPointerMove={resizeImage}
                  onPointerUp={finishImageResize}
                  onPointerCancel={finishImageResize}
                  onKeyDown={resizeImageWithKeyboard}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                >
                  <span aria-hidden="true" />
                </button>
              ))}
              <div
                role="toolbar"
                aria-label="Selected image actions"
                data-image-resize-control
                className={`activity-image-action-widget activity-image-action-widget-${imageActionPlacement}`}
              >
                <button
                  type="button"
                  aria-label="Open full image in a new tab"
                  title="Open full image in a new tab"
                  className="activity-image-action-button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    openSelectedImage();
                  }}
                >
                  <ExternalLink size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Delete image"
                  title="Delete image"
                  className="activity-image-action-button activity-image-action-delete"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    deleteSelectedImage();
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          {dropMarker && (
            <span
              aria-hidden="true"
              className="activity-image-drop-marker"
              style={{
                top: dropMarker.top - editorRect.top,
                left: dropMarker.left - editorRect.left,
                height: dropMarker.height,
              }}
            />
          )}
        </div>
      )}
      <p role="status" aria-live="polite" className="min-h-4 text-xs text-red-700">
        {message}
      </p>
    </div>
  );
}
