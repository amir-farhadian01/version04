import com.android.build.api.variant.LibraryAndroidComponentsExtension

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}

val legacyPluginNamespaces = mapOf(
    ":geolocator_android" to "com.baseflow.geolocator",
    ":jni" to "com.github.dart_lang.jni",
    ":jni_flutter" to "com.github.dart_lang.jni_flutter",
    ":sign_in_with_apple" to "com.aboutyou.dart_packages.sign_in_with_apple",
)

subprojects {
    val fallbackNamespace = legacyPluginNamespaces[path]
    if (fallbackNamespace != null) {
        pluginManager.withPlugin("com.android.library") {
            extensions.configure<LibraryAndroidComponentsExtension> {
                finalizeDsl { android ->
                    // These installed plugins' legacy namespace guards can miss AGP 8.
                    if (android.namespace.isNullOrBlank()) {
                        android.namespace = fallbackNamespace
                    }
                }
            }
        }
    }
}

subprojects {
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
