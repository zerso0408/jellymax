import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { Alert, Platform } from "react-native";
import { PROFILE_ADD_ROUTE } from "@/constants/Profiles";
import type { SavedServerAccount } from "@/utils/secureCredentials";
import { ProfilePicker } from "./ProfilePicker";

const SERVER = "http://jellyfin.test";
const MAX = "f137a2dd21bbc1b99aa5c0f6bf02a805";
const KIDS = "a656b907eb3a73532e40e44b968d0225";
const GUEST = "9d7ad6afe9afa2dab1a2f6e00ad28fa6";

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockLoginWithSavedCredential = jest.fn();
const mockLoginWithPassword = jest.fn();
const mockRemoveSavedCredential = jest.fn();
const mockSaveCurrentAccount = jest.fn();
let mockAccounts: SavedServerAccount[] = [];
let mockKidsMode = false;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, values?: { name?: string }) =>
      values?.name ? `${key}: ${values.name}` : key,
  }),
}));
jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual("react");
    useEffect(effect, [effect]);
  },
}));
jest.mock("@/hooks/useAppRouter", () => ({
  __esModule: true,
  default: () => ({ replace: mockReplace, push: mockPush, back: mockBack }),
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
    loginWithPassword: mockLoginWithPassword,
    removeSavedCredential: mockRemoveSavedCredential,
    saveCurrentAccount: mockSaveCurrentAccount,
  }),
}));
jest.mock("@/utils/secureCredentials", () => ({
  getPreviousServers: () => [
    { address: "http://jellyfin.test", name: "Home", accounts: mockAccounts },
  ],
}));
const mockShowModal = jest.fn();
const mockHideModal = jest.fn();
jest.mock("@/providers/GlobalModalProvider", () => ({
  useGlobalModal: () => ({
    showModal: mockShowModal,
    hideModal: mockHideModal,
  }),
}));
jest.mock("@/components/common/ServerImage", () => ({ Image: () => null }));
// The prompts are sheets with their own specs: here whether they open, and
// what a right answer does.
jest.mock("@/components/PINEntryModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    PINEntryModal: ({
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
jest.mock("@/hooks/useKidsMode", () => ({
  useKidsMode: () => mockKidsMode,
}));
jest.mock("@/components/SaveAccountModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    SaveAccountModal: ({
      visible,
      onSave,
    }: {
      visible: boolean;
      onSave: (type: string, pin?: string) => void;
    }) =>
      visible ? (
        <Pressable onPress={() => onSave("pin", "1234")}>
          <Text>pick PIN</Text>
        </Pressable>
      ) : null,
  };
});
jest.mock("@/components/PasswordEntryModal", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    PasswordEntryModal: ({
      visible,
      username,
      onSubmit,
    }: {
      visible: boolean;
      username: string;
      onSubmit: (password: string) => void;
    }) =>
      visible ? (
        <Pressable onPress={() => onSubmit("secret")}>
          <Text>{`password for ${username}`}</Text>
        </Pressable>
      ) : null,
  };
});

const account = (
  userId: string,
  username: string,
  securityType: SavedServerAccount["securityType"] = "none",
): SavedServerAccount => ({ userId, username, securityType, savedAt: 1 });

describe("ProfilePicker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockKidsMode = false;
    mockLoginWithSavedCredential.mockResolvedValue(undefined);
    mockAccounts = [
      account(MAX, "Max"),
      account(KIDS, "Kinder"),
      account(GUEST, "Gast", "pin"),
    ];
  });

  it("lists the profiles saved for the server, and one to add", async () => {
    await render(<ProfilePicker />);

    expect(screen.getByText("Max")).toBeTruthy();
    expect(screen.getByText("Kinder")).toBeTruthy();
    expect(screen.getByText("Gast")).toBeTruthy();
    expect(screen.getByText("profiles.current")).toBeTruthy();
    expect(screen.getAllByText("profiles.add").length).toBeGreaterThan(0);
  });

  it("switches to an unprotected profile and goes home", async () => {
    await render(<ProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Kinder"));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/(tabs)/(home)"),
    );
    expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, KIDS);
  });

  it("asks a protected profile's PIN before it switches", async () => {
    await render(<ProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Gast"));
    expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByText("PIN for Gast"));

    await waitFor(() =>
      expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, GUEST),
    );
  });

  it("goes home without switching from the profile signed in now", async () => {
    await render(<ProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Max"));

    expect(mockReplace).toHaveBeenCalledWith("/(auth)/(tabs)/(home)");
    expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
  });

  it("offers to save a signed in profile that is not saved before switching away", async () => {
    mockAccounts = [account(KIDS, "Kinder")];
    const alert = jest.spyOn(Alert, "alert");
    await render(<ProfilePicker />);

    await fireEvent.press(screen.getByLabelText("Kinder"));

    const buttons = alert.mock.lastCall?.[2] ?? [];
    const keep = buttons.find((b) => b.text === "profiles.keep_and_switch");
    await keep?.onPress?.();

    expect(mockSaveCurrentAccount).toHaveBeenCalledWith({ serverName: "Home" });
    await waitFor(() =>
      expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, KIDS),
    );
  });

  it("removes a saved profile from the device on a long press", async () => {
    const alert = jest.spyOn(Alert, "alert");
    await render(<ProfilePicker />);

    await fireEvent(screen.getByLabelText("Kinder"), "longPress");
    const buttons = alert.mock.lastCall?.[2] ?? [];
    await buttons.find((b) => b.text === "profiles.remove")?.onPress?.();

    expect(mockRemoveSavedCredential).toHaveBeenCalledWith(SERVER, KIDS);
  });

  it("offers no removal of the profile signed in now", async () => {
    const alert = jest.spyOn(Alert, "alert");
    await render(<ProfilePicker />);

    await fireEvent(screen.getByLabelText("Max"), "longPress");

    expect(alert).not.toHaveBeenCalled();
  });

  it("protects the grown-up profile signed in now with a PIN", async () => {
    await render(<ProfilePicker />);

    await fireEvent.press(screen.getByText("profiles.protect: Max"));
    await fireEvent.press(await screen.findByText("pick PIN"));

    await waitFor(() =>
      expect(mockSaveCurrentAccount).toHaveBeenCalledWith({
        securityType: "pin",
        pinCode: "1234",
        serverName: "Home",
      }),
    );
  });

  describe("in kids mode", () => {
    beforeEach(() => {
      mockKidsMode = true;
      mockAccounts = [
        account(MAX, "Max"),
        account(KIDS, "Kinder"),
        account(GUEST, "Gast", "pin"),
      ];
    });

    it("leaves only through a protected profile, behind its PIN", async () => {
      await render(<ProfilePicker />);

      await fireEvent.press(screen.getByLabelText("Gast"));
      await fireEvent.press(await screen.findByText("PIN for Gast"));

      await waitFor(() =>
        expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(
          SERVER,
          GUEST,
        ),
      );
    });

    it("asks for the password of an unprotected profile, so there is a way back", async () => {
      mockLoginWithPassword.mockResolvedValue(undefined);
      await render(<ProfilePicker />);

      await fireEvent.press(screen.getByLabelText("Kinder"));

      expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
      await fireEvent.press(await screen.findByText("password for Kinder"));

      await waitFor(() =>
        expect(mockLoginWithPassword).toHaveBeenCalledWith(
          SERVER,
          "Kinder",
          "secret",
        ),
      );
    });

    it("offers no adding, removing or protecting", async () => {
      const alert = jest.spyOn(Alert, "alert");
      await render(<ProfilePicker />);

      await fireEvent(screen.getByLabelText("Gast"), "longPress");

      expect(alert).not.toHaveBeenCalled();
      expect(screen.queryByLabelText("profiles.add")).toBeNull();
      expect(screen.queryByText(/profiles\.protect/)).toBeNull();
      expect(screen.getByText("profiles.kids_mode")).toBeTruthy();
    });
  });

  describe("over the home (at launch, from the header)", () => {
    it("closes once the profile is switched, rather than opening the home", async () => {
      await render(<ProfilePicker modal />);

      await fireEvent.press(screen.getByLabelText("Kinder"));

      await waitFor(() => expect(mockBack).toHaveBeenCalled());
      expect(mockLoginWithSavedCredential).toHaveBeenCalledWith(SERVER, KIDS);
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it("closes on the profile used now, and keeps it", async () => {
      await render(<ProfilePicker modal />);

      await fireEvent.press(screen.getByLabelText("profiles.close"));

      expect(mockBack).toHaveBeenCalled();
      expect(mockLoginWithSavedCredential).not.toHaveBeenCalled();
    });

    it("is the picking and adding: no protecting or start choice", async () => {
      await render(<ProfilePicker modal />);

      expect(screen.queryByText(/profiles\.protect/)).toBeNull();
      expect(screen.queryByText("profiles.start_title")).toBeNull();
    });

    it("adds a profile in a sheet over it", async () => {
      await render(<ProfilePicker modal />);

      await fireEvent.press(screen.getByLabelText("profiles.add"));

      expect(mockPush).toHaveBeenCalledWith(PROFILE_ADD_ROUTE);
      expect(mockShowModal).not.toHaveBeenCalled();
    });
  });

  describe("over the home in the browser and the desktop app", () => {
    const os = Platform.OS;
    beforeEach(() => {
      Platform.OS = "web";
    });
    afterEach(() => {
      Platform.OS = os;
    });

    it("adds a profile in a dialog, and closes with it once added", async () => {
      await render(<ProfilePicker modal />);
      await fireEvent.press(screen.getByLabelText("profiles.add"));
      expect(mockPush).not.toHaveBeenCalled();

      mockShowModal.mock.calls[0][0].props.onDone();
      expect(mockHideModal).toHaveBeenCalled();
      expect(mockBack).toHaveBeenCalled();
    });

    it("offers no adding in kids mode", async () => {
      mockKidsMode = true;
      await render(<ProfilePicker modal />);
      expect(screen.queryByLabelText("profiles.add")).toBeNull();
    });
  });

  it("offers the start choice on the profiles page", async () => {
    await render(<ProfilePicker />);
    expect(screen.getByText("profiles.start_title")).toBeTruthy();
  });
});
