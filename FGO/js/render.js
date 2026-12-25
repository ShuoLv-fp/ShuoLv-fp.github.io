export const MOONCELL_MISSING = 'Mooncell 当前未提供';

export function mooncellValue(value) {
  if (value == null || String(value).trim() === '') return MOONCELL_MISSING;
  return String(value);
}

export function mooncellDisplayText(value) {
  let text = mooncellValue(value);
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(/<\/?noinclude>/gi, '');
  text = text.replace(/<ref[^>]*>([\s\S]*?)<\/ref>/gi, '（$1）');
  text = text.replace(/\{\{popup\|([^{}]*)\}\}/g, (_, body) => {
    const content = body.split('|').find(part => part.startsWith('内容='))?.slice(3) || '';
    return content ? `（${content}）` : '';
  });
  text = text.replace(/\{\{(?:特攻|特性)\|([^{}]*)\}\}/g, (_, body) => {
    const positional = body.split('|').filter(part => part && !part.includes('='));
    const preferred = [...positional].reverse().find(part => /^〔.*〕$/.test(part)) || positional[0] || '';
    return /^〔.*〕$/.test(preferred) ? preferred : `〔${preferred}〕`;
  });
  text = text.replace(/〔((?:〔[^〔〕]+〕(?:(?:或|与|·|、|／|\/))?){2,})〕/g, '$1');
  text = text.replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1');
  return text.trim();
}

export function localAssetPath(path) {
  if (!path) return '';
  const root = globalThis.document?.documentElement?.dataset.assetRoot ?? '..';
  return `${root}/${String(path).replace(/^\.\.\//, '').replace(/^\//, '')}`;
}

export function element(tag, options = {}, doc = globalThis.document) {
  const node = doc.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text != null) node.textContent = String(options.text);
  if (options.id) node.id = options.id;
  if (options.hidden != null) node.hidden = Boolean(options.hidden);
  for (const [name, value] of Object.entries(options.attrs || {})) {
    if (value != null) node.setAttribute(name, String(value));
  }
  for (const [name, value] of Object.entries(options.dataset || {})) {
    if (value != null) node.dataset[name] = String(value);
  }
  if (options.children) node.append(...options.children.filter(Boolean));
  return node;
}

export function replaceChildren(node, ...children) {
  node.replaceChildren(...children.filter(Boolean));
  return node;
}

export function labelValue(label, value, className = 'data-pair') {
  return element('div', {
    className,
    children: [
      element('dt', { text: label }),
      element('dd', { text: mooncellValue(value) }),
    ],
  });
}

export function statusLabel(flags = []) {
  if (flags.includes('unavailable')) return 'Mooncell 标记为无法召唤';
  if (flags.includes('unreviewed')) return 'Mooncell 内容待复核';
  return '';
}

export function imageOrPlaceholder(asset, alt, className = '') {
  const wrapper = element('div', { className: `asset-frame ${className}`.trim() });
  if (!asset?.local_path || asset.status === 'upstream_missing') {
    wrapper.append(element('span', { className: 'asset-missing', text: 'Mooncell 原图缺失' }));
    return wrapper;
  }
  const image = element('img', {
    attrs: {
      src: localAssetPath(asset.local_path),
      alt,
      // 不使用 loading="lazy"：该函数也用于默认隐藏的标签面板，
      // 浏览器不会为隐藏子树中的懒加载图片发起请求。
      decoding: 'async',
    },
  });
  image.addEventListener('error', () => {
    wrapper.replaceChildren(element('span', { className: 'asset-missing', text: '本地图片未找到，请重新同步' }));
  }, { once: true });
  wrapper.append(image);
  return wrapper;
}

export function sectionHeading(eyebrow, title, copy = '') {
  return element('header', {
    className: 'section-heading',
    children: [
      element('p', { className: 'eyebrow', text: eyebrow }),
      element('h1', { text: title }),
      copy ? element('p', { className: 'section-copy', text: copy }) : null,
    ],
  });
}
