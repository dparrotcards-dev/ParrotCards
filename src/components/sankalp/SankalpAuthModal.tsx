import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AuthPage } from '../../pages/AuthPage';

interface SankalpAuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
  ariaLabel?: string;
}

export const SankalpAuthModal: React.FC<SankalpAuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  ariaLabel = 'Sign in with Google or Email',
}) => {
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className="relative mx-auto my-4 w-full max-w-lg rounded-3xl bg-[#FFFDF9] shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in"
          className="absolute right-3 top-3 z-10 rounded-full bg-[#F2ECE1] p-2 text-[#54160A] transition hover:bg-[#EAE2D5]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
        <AuthPage onAuthenticated={onAuthenticated} />
      </section>
    </div>,
    document.body,
  );
};
