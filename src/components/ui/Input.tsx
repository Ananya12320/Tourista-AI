import {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  forwardRef,
  useId,
} from 'react';

interface BaseFieldProps {
  label?: string;
  helperText?: string;
  error?: string;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & BaseFieldProps;
type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & BaseFieldProps;
type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & BaseFieldProps;

const FIELD_BASE =
  'w-full bg-white text-[#222222] placeholder:text-[#5C636A]/70 border border-[#E5E7EB] rounded-[10px] text-sm transition-colors duration-150 focus:outline-none focus:border-[#176B58] focus:ring-2 focus:ring-[#176B58]/15 disabled:bg-[#F7F7F7] disabled:text-[#5C636A] disabled:cursor-not-allowed';

const FIELD_ERROR = 'border-[#DC2626] focus:border-[#DC2626] focus:ring-[#DC2626]/15';

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, helperText, error, className = '', id, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const descriptionId = error || helperText ? `${fieldId}-desc` : undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-sm font-medium text-[#222222]"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        className={[FIELD_BASE, 'h-10 px-3.5', error ? FIELD_ERROR : '', className]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />
      {(error || helperText) && (
        <p
          id={descriptionId}
          className={`text-xs ${error ? 'text-[#DC2626]' : 'text-[#5C636A]'}`}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ label, helperText, error, className = '', id, ...props }, ref) {
    const generatedId = useId();
    const fieldId = id ?? generatedId;
    const descriptionId = error || helperText ? `${fieldId}-desc` : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={fieldId}
            className="block text-sm font-medium text-[#222222]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          aria-invalid={Boolean(error)}
          aria-describedby={descriptionId}
          className={[
            FIELD_BASE,
            'px-3.5 py-2.5 leading-relaxed resize-y',
            error ? FIELD_ERROR : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {(error || helperText) && (
          <p
            id={descriptionId}
            className={`text-xs ${error ? 'text-[#DC2626]' : 'text-[#5C636A]'}`}
          >
            {error ?? helperText}
          </p>
        )}
      </div>
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, helperText, error, className = '', id, children, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const descriptionId = error || helperText ? `${fieldId}-desc` : undefined;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={fieldId}
          className="block text-sm font-medium text-[#222222]"
        >
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={descriptionId}
        className={[FIELD_BASE, 'h-10 px-3', error ? FIELD_ERROR : '', className]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {children}
      </select>
      {(error || helperText) && (
        <p
          id={descriptionId}
          className={`text-xs ${error ? 'text-[#DC2626]' : 'text-[#5C636A]'}`}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
});
