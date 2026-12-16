import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let activePortalCount = 0;
let savedScrollY = 0;
let savedHtmlOverflow = '';
let savedHtmlHeight = '';
let savedBodyOverflow = '';
let savedBodyPosition = '';
let savedBodyTop = '';
let savedBodyLeft = '';
let savedBodyRight = '';
let savedBodyWidth = '';

function acquireViewportLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (activePortalCount === 0) {
    savedScrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;

    const html = document.documentElement;
    const body = document.body;

    savedHtmlOverflow = html.style.overflow;
    savedHtmlHeight = html.style.height;
    savedBodyOverflow = body.style.overflow;
    savedBodyPosition = body.style.position;
    savedBodyTop = body.style.top;
    savedBodyLeft = body.style.left;
    savedBodyRight = body.style.right;
    savedBodyWidth = body.style.width;

    // Shrink the scrollable document height to the active viewport (100dvh)
    // while keeping the visual background anchored at the user's current scroll offset.
    html.style.overflow = 'hidden';
    html.style.height = '100dvh';
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${savedScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
  }
  activePortalCount += 1;
}

function releaseViewportLock() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activePortalCount = Math.max(0, activePortalCount - 1);
  if (activePortalCount === 0) {
    const html = document.documentElement;
    const body = document.body;

    html.style.overflow = savedHtmlOverflow;
    html.style.height = savedHtmlHeight;
    body.style.overflow = savedBodyOverflow;
    body.style.position = savedBodyPosition;
    body.style.top = savedBodyTop;
    body.style.left = savedBodyLeft;
    body.style.right = savedBodyRight;
    body.style.width = savedBodyWidth;

    const restoreY = savedScrollY;
    window.scrollTo({ top: restoreY, behavior: 'auto' });
  }
}

interface ModalPortalProps {
  children: React.ReactNode;
  lockViewport?: boolean;
}

export const ModalPortal: React.FC<ModalPortalProps> = ({ children, lockViewport = true }) => {
  useEffect(() => {
    if (!lockViewport) return;
    acquireViewportLock();
    return () => {
      releaseViewportLock();
    };
  }, [lockViewport]);

  if (typeof document === 'undefined' || !document.body) {
    return <>{children}</>;
  }

  return createPortal(children, document.body);
};
