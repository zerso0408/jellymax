import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Colors } from "@/constants/Colors";
import {
  preferredButton,
  resetWebAlertsForTests,
  showWebAlert,
  WebAlertHost,
} from "./WebAlert";

beforeEach(() => resetWebAlertsForTests());

describe("preferredButton", () => {
  it("is the one marked preferred", () => {
    const keep = { text: "Keep", isPreferred: true };
    expect(preferredButton([keep, { text: "Other" }])).toBe(keep);
  });

  it("is the last that neither cancels nor destroys", () => {
    const ok = { text: "OK" };
    expect(preferredButton([{ text: "Cancel", style: "cancel" }, ok])).toBe(ok);
  });

  // Enter on "Delete everything?" must not delete.
  it("is none when the choices are cancel and destroy", () => {
    expect(
      preferredButton([
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive" },
      ]),
    ).toBeUndefined();
  });
});

describe("WebAlertHost", () => {
  // react-native-web's Alert.alert does nothing: the question to remove a
  // server or log out was never shown in the browser.
  it("shows the question and runs the answer picked", async () => {
    const onDelete = jest.fn();
    await render(<WebAlertHost />);

    await act(() =>
      showWebAlert("Remove server?", "It will be forgotten.", [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: onDelete },
      ]),
    );
    expect(screen.getByText("Remove server?")).toBeOnTheScreen();
    expect(screen.getByText("It will be forgotten.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByText("Remove"));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Remove server?")).not.toBeOnTheScreen();
  });

  it("shows a lone OK for an alert with no buttons", async () => {
    await render(<WebAlertHost />);
    await act(() => showWebAlert("Saved"));
    expect(screen.getByText("OK")).toBeOnTheScreen();
  });

  // The accent is white, and so was the label on it.
  it("labels the preferred button in black, the others in white", async () => {
    await render(<WebAlertHost />);
    await act(() =>
      showWebAlert("Log out?", undefined, [
        { text: "Cancel", style: "cancel" },
        { text: "Log out" },
      ]),
    );
    expect(screen.getByText("Log out")).toHaveStyle({
      color: Colors.onPrimary,
    });
    expect(screen.getByText("Cancel")).not.toHaveStyle({
      color: Colors.onPrimary,
    });
  });

  it("shows the next alert once the first is answered", async () => {
    await render(<WebAlertHost />);
    await act(() => {
      showWebAlert("First");
      showWebAlert("Second");
    });
    expect(screen.queryByText("Second")).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByText("OK"));
    expect(screen.getByText("Second")).toBeOnTheScreen();
  });

  it("answers with the cancel button when closed beside the dialog", async () => {
    const onCancel = jest.fn();
    await render(<WebAlertHost />);
    await act(() =>
      showWebAlert("Log out?", undefined, [
        { text: "Cancel", style: "cancel", onPress: onCancel },
        { text: "Log out" },
      ]),
    );

    await fireEvent.press(screen.getByLabelText("common.close"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Log out?")).not.toBeOnTheScreen();
  });
});
