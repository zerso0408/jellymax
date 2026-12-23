import { render, screen, waitFor } from "@testing-library/react-native";
import { POSTER_ASPECT_RATIO } from "@/constants/Values";
import { QueryWrapper } from "@/test-utils/queryWrapper";
import { MyRequestsSlide } from "./MyRequestsSlide";

const mockRequests = jest.fn();
jest.mock("@/hooks/useSeerr", () => ({
  useSeerr: () => ({
    seerrApi: { requests: mockRequests },
    seerrUser: { id: 7 },
  }),
}));
// The card's details and badge have their spec, useSeerrRequestCard.test.tsx.
jest.mock("@/hooks/useSeerrRequestCard", () => ({
  useSeerrRequestCard: (request: { id: number }) => ({
    title: `title ${request.id}`,
    canRequest: false,
    badgeText: {},
    posterSrc: "",
  }),
}));
jest.mock("@/components/common/SeerrItemRouter", () => ({
  TouchableSeerrRouter: ({ children }: { children: React.ReactNode }) =>
    children,
}));

describe("MyRequestsSlide", () => {
  test("asks for the person's own requests and drops anyone else's", async () => {
    mockRequests.mockResolvedValue({
      results: [
        { id: 1, requestedBy: { id: 7 } },
        { id: 2, requestedBy: { id: 9 } },
      ],
    });
    await render(<MyRequestsSlide />, { wrapper: QueryWrapper });

    await waitFor(() => expect(screen.getByText("title 1")).toBeTruthy());
    expect(screen.queryByText("title 2")).toBeNull();
    expect(mockRequests).toHaveBeenCalledWith(
      expect.objectContaining({ requestedBy: 7 }),
    );
  });

  test("gives the poster its height by style, which the browser build keeps", async () => {
    mockRequests.mockResolvedValue({
      results: [{ id: 1, requestedBy: { id: 7 } }],
    });
    await render(<MyRequestsSlide />, { wrapper: QueryWrapper });
    expect(await screen.findByTestId("my-request-poster")).toHaveStyle({
      aspectRatio: POSTER_ASPECT_RATIO,
    });
  });

  test("nothing without requests", async () => {
    mockRequests.mockResolvedValue({ results: [] });
    await render(<MyRequestsSlide />, { wrapper: QueryWrapper });
    await waitFor(() => expect(mockRequests).toHaveBeenCalled());
    expect(screen.queryByTestId("my-requests")).toBeNull();
  });
});
