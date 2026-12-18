import { Text } from "@/components/common/Text";
import { Loader } from "@/components/Loader";

/** What a server page shows in place of its list: loading, or why not. */
export const ServerListState: React.FC<{ message?: string }> = ({ message }) =>
  message ? (
    <Text className='text-center text-neutral-500 mt-8'>{message}</Text>
  ) : (
    <Loader className='mt-8' />
  );
