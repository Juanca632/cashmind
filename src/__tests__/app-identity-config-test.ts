import config from "../../app.json";

describe("Recognize the app on the phone", () => {
  it("Updates keep working: the package name and the EAS slug do not change", () => {
    expect(config.expo.android.package).toBe("com.juancrestrepo.cashmind");
    expect(config.expo.slug).toBe("cashmind");
  });

});

describe("Build the release APK", () => {
});
