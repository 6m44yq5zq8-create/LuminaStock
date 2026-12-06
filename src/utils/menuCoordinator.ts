const MENU_OPEN_EVENT = 'luminastock:menu-open';

/**
 * Announces that a dropdown, popover, omnibar, or modal has opened so any sibling menu
 * can dismiss cleanly (preventing stacked overlapping popovers across isolated components).
 */
export function announceMenuOpen(menuId: string): void {
  window.dispatchEvent(new CustomEvent<string>(MENU_OPEN_EVENT, { detail: menuId }));
}

export function subscribeMenuOpen(
  myMenuId: string,
  onOtherMenuOpen: () => void
): () => void {
  const handler = (e: Event) => {
    const openedId = (e as CustomEvent<string>).detail;
    if (openedId && openedId !== myMenuId) {
      onOtherMenuOpen();
    }
  };
  window.addEventListener(MENU_OPEN_EVENT, handler);
  return () => window.removeEventListener(MENU_OPEN_EVENT, handler);
}
