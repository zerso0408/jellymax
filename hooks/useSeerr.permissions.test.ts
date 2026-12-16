import type { AxiosAdapter } from "axios";
import { SeerrApi } from "@/hooks/useSeerr";
import { canSeeOthersRequests, Permission } from "@/utils/seerr/permissions";
import { type MediaRequestBody, MediaType } from "@/utils/seerr/types";

// With the admin API key Seerr answers every call as the admin: it hands out
// everyone's requests and takes a request in anyone's name. The client keeps
// a user to what their own Seerr permissions allow.

const SELF = 7;
const OTHER = 9;

type Asked = {
  method?: string;
  url?: string;
  params?: unknown;
  data?: unknown;
};

/** A client signed in as SELF, with or without the key, recording each call. */
const client = ({
  apiKey,
  seesOthersRequests = false,
  requestsForOthers = false,
  requests = [],
}: {
  apiKey?: string;
  seesOthersRequests?: boolean;
  requestsForOthers?: boolean;
  requests?: unknown[];
}) => {
  const asked: Asked[] = [];
  const api = new SeerrApi("https://seerr.example", {}, apiKey);
  api.actAsUserId = SELF;
  api.seesOthersRequests = seesOthersRequests;
  api.requestsForOthers = requestsForOthers;
  const adapter: AxiosAdapter = async (config) => {
    asked.push({
      method: config.method,
      url: config.url,
      params: config.params,
      data: config.data ? JSON.parse(config.data) : undefined,
    });
    return {
      data:
        config.method === "get"
          ? { pageInfo: { results: requests.length }, results: requests }
          : {},
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  api.axios.defaults.adapter = adapter;
  return { api, asked };
};

const requestOf = (userId: number) => ({
  id: userId * 100,
  status: 1,
  requestedBy: { id: userId, displayName: `user ${userId}` },
});

describe("canSeeOthersRequests", () => {
  test("admins and request managers only", () => {
    expect(canSeeOthersRequests(Permission.ADMIN)).toBe(true);
    expect(canSeeOthersRequests(Permission.MANAGE_REQUESTS)).toBe(true);
    expect(canSeeOthersRequests(Permission.REQUEST_VIEW)).toBe(false);
    expect(canSeeOthersRequests(Permission.REQUEST)).toBe(false);
  });
});

describe("SeerrApi.requests", () => {
  test("a user who may not see others' gets only their own", async () => {
    const { api, asked } = client({
      apiKey: "key",
      requests: [requestOf(SELF), requestOf(OTHER)],
    });
    const page = await api.requests();
    expect(page.results?.map((r) => r.requestedBy?.id)).toEqual([SELF]);
    expect(asked[0].params).toMatchObject({ requestedBy: SELF });
  });

  test("an admin or a request manager gets everyone's", async () => {
    const { api, asked } = client({
      apiKey: "key",
      seesOthersRequests: true,
      requests: [requestOf(SELF), requestOf(OTHER)],
    });
    const page = await api.requests();
    expect(page.results).toHaveLength(2);
    expect(asked[0].params).not.toHaveProperty("requestedBy");
  });
});

describe("SeerrApi.request", () => {
  const body: MediaRequestBody = { mediaId: 1, mediaType: MediaType.MOVIE };

  // Whatever user a screen put in the request, it goes in the user's own name.
  test("a user who may not request for others asks in their own name", async () => {
    const { api, asked } = client({ apiKey: "key" });
    await api.request({ ...body, userId: OTHER });
    expect(asked[0].data).toMatchObject({ userId: SELF });
  });

  // Seerr refuses a named user, even one's own, from such a user.
  test("without the key, such a user names nobody", async () => {
    const { api, asked } = client({});
    await api.request({ ...body, userId: OTHER });
    expect(asked[0].data).not.toHaveProperty("userId");
  });

  test("someone who may request for others names who they chose", async () => {
    const { api, asked } = client({ apiKey: "key", requestsForOthers: true });
    await api.request({ ...body, userId: OTHER });
    expect(asked[0].data).toMatchObject({ userId: OTHER });
  });
});

describe("approving and declining", () => {
  test("is refused before it leaves for a user who does not manage requests", async () => {
    const { api, asked } = client({ apiKey: "key" });
    await expect(api.approveRequest(1)).rejects.toThrow();
    await expect(api.declineRequest(1)).rejects.toThrow();
    expect(asked).toEqual([]);
  });

  test("goes out for a request manager", async () => {
    const { api, asked } = client({ apiKey: "key", seesOthersRequests: true });
    await api.approveRequest(1);
    expect(asked).toHaveLength(1);
  });
});
