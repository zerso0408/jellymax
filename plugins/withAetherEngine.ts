import { type ConfigPlugin, withXcodeProject } from "expo/config-plugins";

const PACKAGE_PATH = "../modules/mpv-player/aether-host";
const PRODUCT_NAME = "StreamyfinAether";

/**
 * Links and embeds the AetherEngine wrapper (modules/mpv-player/aether-host) in the app target.
 * The MpvPlayer pod compiles against it, but a pod is a static library: only the app's own
 * link can pull a dynamic package product in, and Xcode embeds it only for the app target.
 */
const withAetherEngine: ConfigPlugin = (config) =>
  withXcodeProject(config, (cfg) => {
    // The xcode project object has no usable typings — keep `any` here.
    const project: any = cfg.modResults;
    const objects = project.hash.project.objects;
    objects.XCLocalSwiftPackageReference ??= {};
    objects.XCSwiftPackageProductDependency ??= {};

    const alreadyLinked = Object.values(
      objects.XCSwiftPackageProductDependency,
    ).some((dep: any) => dep?.productName === PRODUCT_NAME);
    if (alreadyLinked) return cfg;

    const packageRef = project.generateUuid();
    objects.XCLocalSwiftPackageReference[packageRef] = {
      isa: "XCLocalSwiftPackageReference",
      relativePath: `"${PACKAGE_PATH}"`,
    };
    objects.XCLocalSwiftPackageReference[`${packageRef}_comment`] =
      'XCLocalSwiftPackageReference "aether-host"';

    const productRef = project.generateUuid();
    objects.XCSwiftPackageProductDependency[productRef] = {
      isa: "XCSwiftPackageProductDependency",
      package: packageRef,
      productName: PRODUCT_NAME,
    };
    objects.XCSwiftPackageProductDependency[`${productRef}_comment`] =
      PRODUCT_NAME;

    const buildFile = project.generateUuid();
    objects.PBXBuildFile[buildFile] = {
      isa: "PBXBuildFile",
      productRef,
    };
    objects.PBXBuildFile[`${buildFile}_comment`] =
      `${PRODUCT_NAME} in Frameworks`;

    const pbxProject = project.getFirstProject().firstProject;
    pbxProject.packageReferences ??= [];
    pbxProject.packageReferences.push({
      value: packageRef,
      comment: 'XCLocalSwiftPackageReference "aether-host"',
    });

    const target = project.getFirstTarget().firstTarget;
    target.packageProductDependencies ??= [];
    target.packageProductDependencies.push({
      value: productRef,
      comment: PRODUCT_NAME,
    });

    const frameworksPhase = project.pbxFrameworksBuildPhaseObj(
      project.getFirstTarget().uuid,
    );
    frameworksPhase.files.push({
      value: buildFile,
      comment: `${PRODUCT_NAME} in Frameworks`,
    });

    // Linking alone leaves the framework out of the bundle; Xcode embeds a package's binary
    // dependencies on its own, but not the package's own dynamic product.
    const embedFile = project.generateUuid();
    objects.PBXBuildFile[embedFile] = {
      isa: "PBXBuildFile",
      productRef,
      settings: { ATTRIBUTES: ["CodeSignOnCopy", "RemoveHeadersOnCopy"] },
    };
    objects.PBXBuildFile[`${embedFile}_comment`] =
      `${PRODUCT_NAME} in Embed Frameworks`;

    const embedPhaseUuid = project.generateUuid();
    objects.PBXCopyFilesBuildPhase ??= {};
    objects.PBXCopyFilesBuildPhase[embedPhaseUuid] = {
      isa: "PBXCopyFilesBuildPhase",
      buildActionMask: 2147483647,
      dstPath: '""',
      dstSubfolderSpec: 10,
      files: [
        { value: embedFile, comment: `${PRODUCT_NAME} in Embed Frameworks` },
      ],
      name: '"Embed Aether Frameworks"',
      runOnlyForDeploymentPostprocessing: 0,
    };
    objects.PBXCopyFilesBuildPhase[`${embedPhaseUuid}_comment`] =
      "Embed Aether Frameworks";
    target.buildPhases.push({
      value: embedPhaseUuid,
      comment: "Embed Aether Frameworks",
    });

    return cfg;
  });

export default withAetherEngine;
