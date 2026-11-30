// Kleiner DOM-Baukasten für die Browser-Skripte. Texte kommen nur als Textknoten hinein, nie als HTML (AK-22).
type Child = Node | string;

interface Props {
  class?: string;
  attrs?: Record<string, string>;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, children: Child[] = []) {
  const node = document.createElement(tag);
  if (props.class) node.className = props.class;
  for (const [name, value] of Object.entries(props.attrs ?? {})) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

// Text nur für Bildschirmleser, z. B. „beste Antwort“ neben der farbigen Markierung.
export const srOnly = (text: string) => el('span', { class: 'sr-only' }, [text]);
