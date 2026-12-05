import { Alert, AlertDescription } from '@/component-library/alert';
import { FaCheckCircle } from 'react-icons/fa';
import { IoWarning } from 'react-icons/io5';

interface FormMessageProps {
  message?: string;
}

const FormError = ({ message }: FormMessageProps) => {
  return message ? (
    <Alert className="border-transparent bg-destructive text-destructive-foreground [&>svg]:text-destructive-foreground">
      <IoWarning />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : (
    <></>
  );
};

const FormWarning = ({ message }: FormMessageProps) => {
  return message ? (
    <Alert variant="destructive">
      <IoWarning />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : (
    <></>
  );
};

const FormSuccess = ({ message }: FormMessageProps) => {
  return message ? (
    <Alert className="border-transparent bg-emerald-800 text-destructive-foreground [&>svg]:text-destructive-foreground">
      <FaCheckCircle />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  ) : (
    <></>
  );
};

export { FormError, FormWarning, FormSuccess };
