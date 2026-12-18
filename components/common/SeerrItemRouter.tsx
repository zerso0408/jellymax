import { useSegments } from "expo-router";
import type React from "react";
import { type PropsWithChildren } from "react";
import {
  HoverTouchable,
  type HoverTouchableProps,
} from "@/components/common/HoverTouchable";
import useRouter from "@/hooks/useAppRouter";
import { seerrTabGroup } from "@/utils/seerr/navigation";
import type {
  MovieDetails,
  MovieResult,
  TvDetails,
  TvResult,
} from "@/utils/seerr/types";
import { MediaType, type PersonCreditCast } from "@/utils/seerr/types";

interface Props extends HoverTouchableProps {
  result?: MovieResult | TvResult | MovieDetails | TvDetails | PersonCreditCast;
  mediaTitle?: string;
  releaseYear?: number;
  canRequest: boolean;
  posterSrc: string;
  mediaType?: MediaType;
}

export const TouchableSeerrRouter: React.FC<PropsWithChildren<Props>> = ({
  result,
  mediaTitle,
  releaseYear,
  canRequest,
  posterSrc,
  mediaType,
  children,
  ...props
}) => {
  const router = useRouter();
  const segments = useSegments();

  const from = seerrTabGroup(segments as string[]);
  if (!from) return null;

  return (
    <HoverTouchable
      onPress={() => {
        if (!result) return;

        router.push({
          pathname: `/(auth)/(tabs)/${from}/seerr/page`,
          // @ts-expect-error
          params: {
            ...result,
            mediaTitle,
            releaseYear,
            canRequest: canRequest.toString(),
            posterSrc,
            mediaType,
          },
        });
      }}
      {...props}
    >
      {children}
    </HoverTouchable>
  );
};
