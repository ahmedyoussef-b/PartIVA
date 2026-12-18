"use client";

import { useState } from 'react';

type Toast = {
  id: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
};

type ToastAction = {
  label: string;
  onClick: () => void;
};

export function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = (params: Omit<Toast, 'id'> & { id?: string }) => {
    const id = params.id || Math.random().toString(36).substr(2, 9);
    const newToast: Toast = {
      id,
      title: params.title,
      description: params.description,
      action: params.action,
    };
    setToasts((prev) => [...prev, newToast]);
    // Auto-remove after 5 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return { toast, dismiss, toasts };
}