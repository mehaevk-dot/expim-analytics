import { ComponentProps, ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cva, VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
import { clsx } from "clsx";

const variantClasses = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-indigo-600 text-white hover:bg-indigo-700 px-4 h-11",
        outline: "border border-slate-200 bg-white hover:bg-slate-50 px-4 h-11",
        ghost: "text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 p-2",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  className,
  variant,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof variantClasses>) {
  return (
    <button
      className={twMerge(clsx(variantClasses({ variant }), className))}
      {...props}
    />
  );
}

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-10 bg-slate-950/35 backdrop-blur-xs" />
        <Dialog.Content aria-describedby={undefined} className="popup">
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
            <Dialog.Close aria-label="Закрыть">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
