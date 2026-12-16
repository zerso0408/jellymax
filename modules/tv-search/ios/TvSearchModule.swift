import ExpoModulesCore

public class TvSearchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TvSearchModule")

    View(TvSearchView.self) {
      Events("onChangeText")

      Prop("placeholder") { (view: TvSearchView, value: String?) in
        view.setPlaceholder(value ?? "")
      }

      // A JSON string {"id": n, "text": "..."}: a new id puts the text in the field, the same
      // text twice included. A JSON string, not an object, because a prop that fails to convert
      // is dropped without an error (.claude/learned-facts/expo-view-props-fail-silently).
      Prop("textRequest") { (view: TvSearchView, value: String?) in
        view.applyTextRequest(value)
      }
    }
  }
}
