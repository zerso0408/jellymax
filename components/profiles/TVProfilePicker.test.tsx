import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import type { SavedServerAccount } from "@/utils/secureCredentials";
import { TVProfilePicker } from "./TVProfilePicker";

const SERVER = "http://jellyfin.test";
const MAX = "f137a2dd21bbc1b99aa5c0f6bf02a805";
const KIDS = "a656b907eb3a73532e40e44b968d0225";
const GUEST = "9d7ad6afe9afa2dab1a2f6e00ad28fa6";

const mockBack = jest.fn();
const mockLoginWithSavedCredential = jest.fn();
const mockLogin = jest.fn();
let mockAccounts: SavedServerAccount[] = [];
let mockKidsMode = false;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("expo-router", () => ({ useFocusEffect: () => {} }));
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ clear: jest.fn() }),
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ back: mockBack }),
}));
jest.mock("@/hooks/useKidsMode", () => ({
  useKidsMode: () => mockKidsMode,
}));
jest.mock("@/utils/atoms/api", () => {
  const { atom } = jest.requireActual("jotai");
  return {
    apiAtom: atom({ basePath: "http://jellyfin.test" }),
    userAtom: atom({ Id: "f137a2dd21bbc1b99aa5c0f6bf02a805", Name: "Max" }),
  };
});
jest.mock("@/providers/JellyfinProvider", () => ({
  useJellyfin: () => ({
    loginWithSavedCredential: mockLoginWithSavedCredential,
    loginWithPassword: jest.fn(),
    removeSavedCredential: jest.fn(),
    saveCurrentAccount: jest.fn(),
    login: mockLogin,
  }),
}));
jest.mock("@/utils/secureCredentials", () => ({
  getPreviousServers: () => [
    { address: "http://jellyfin.test", name: "Home", accounts: mockAccounts },
  ],
}));
jest.mock("@/constants/TVTypography", () => ({
  useScaledTVTypography: () => ({ title: 40, body: 24, callout: 20 }),
}));
// The TV building blocks carry focus animation the picker has nothing to do
// with: here a card is a button with its name.
jest.mock("@/components/login/TVUserIcon", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVUserIcon: ({
      username,
      onPress,
      hasTVPreferredFocus,
    }: {
      username: string;
      onPress: () => void;
      hasTVPreferredFocus?: boolean;
    }) => (
      <Pressable
        accessibilityLabel={username}
        accessibilityState={{ selected: hasTVPreferredFocus }}
        onPress={onPress}
      >
        <Text>{username}</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/components/login/TVAddIcon", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVAddIcon: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/components/login/TVAddUserForm", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVAddUserForm: ({
      onLogin,
    }: {
      onLogin: (u: string, p: string, s: boolean) => void;
    }) => (
      <Pressable onPress={() => onLogin("Kinder", "secret", true)}>
        <Text>sign in Kinder</Text>
      </Pressable>
    ),
  };
});
jest.mock("@/components/login/TVSaveAccountModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVSaveAccountModal: ({
      visible,
      onSave,
    }: {
      visible: boolean;
      onSave: (type: string) => void;
    }) =>
      visible ? (
        <Pressable onPress={() => onSave("none")}>
          <Text>no protection</Text>
        </Pressable>
      ) : null,
  };
});
jest.mock("@/components/login/TVPINEntryModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    TVPINEntryModal: ({
      visible,
      onSuccess,
      username,
    }: {
      visible: boolean;
      onSuccess: () => void;
      username: string;
    }) =>
      visible ? (
        <Pressable onPress={onSuccess}>
          <Text>{`PIN for ${username}`}</Text>
        </Pressable>
      ) : null,
  };
});
jest.mock("@/components/login/TVPasswordEntryModal", () => ({
  TVPasswordEntryModal: () => null,
}));

const account = (
  userId: string,
  username: string,
  securityType: SavedServerAccount["securityType"] = "none",
): SavedServerAccount => ({ userId, username, securityType, savedAt: 1 });

describe("TVProfilePicker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockKidsMode = false;
    mockLoginWithSavedCredential.mockResolvedValue(undefined);
    mockLogin.mockResolvedValue(undefined);
    mockAccounts = [
      account(MAX, "Max"),
      account(KIDS, "Kinder"),
      account(GUEST, "Gast", "pin"),
    ];
  });

  it("starts the focus on the profile used now", async () => {
    await render(<TVProfilePicker />);

    expect(screen.getByLabelText("Max").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: true }),
    );
    expect(screen.getByLabelText("Kinder").props.accessibilityState).toEqual(
      expect.objectContaining({ selected: false }),
    );
  });

  it("switches to a profile and closes, once", async () => {
    await render(<TVProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Kinder"));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, KIDS);
  });

  it("asks a protected profile's PIN first", async () => {
    await render(<TVProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Gast"));
    expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByText("PIN for Gast"));

    await waitFor(() =>
      expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, GUEST),
    );
  });

  it("adds a profile, saved with the protection picked, and closes", async () => {
    mockAccounts = [account(MAX, "Max")];
    await render(<TVProfilePicker />);

    await fireEvent.press(screen.getByText("profiles.add"));
    await fireEvent.press(screen.getByText("sign in Kinder"));
    await fireEvent.press(await screen.findByText("no protection"));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(mockLogin).toHaveBeenCalledWith("Kinder", "secret", "Home", {
      saveAccount: true,
      securityType: "none",
      pinCode: undefined,
    });
  });

  describe("in kids mode", () => {
    beforeEach(() => {
      mockKidsMode = true;
    });

    it("opens no unprotected profile and offers no adding", async () => {
      await render(<TVProfilePicker />);

      await fireEvent.press(screen.getByLabelText("Kinder"));

      expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
      expect(screen.queryByText("profiles.add")).toBeNull();
      expect(screen.getByText("profiles.kids_mode")).toBeTruthy();
    });
  });
});
