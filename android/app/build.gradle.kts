import javax.inject.Inject

plugins {
    id("com.android.application")
}

android {
    namespace = "app.beltquest"
    compileSdk {
        version = release(37)
    }
    defaultConfig {
        applicationId = "app.beltquest"
        minSdk = 29
        targetSdk = 37
        versionCode = 1
        versionName = "1.0"
    }
    // The download APK. release.sh passes in your own signing key; without it,
    // the computer's standard Android key is used.
    val password = System.getenv("BELTQUEST_PASSWORD")
    signingConfigs {
        if (password != null) create("own") {
            storeFile = file(System.getenv("BELTQUEST_KEYSTORE"))
            storePassword = password
            keyAlias = "beltquest"
            keyPassword = password
        }
    }
    buildTypes {
        release {
            signingConfig = signingConfigs.getByName(if (password != null) "own" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

// The app shows the web files from the top of the repository, so there is only one copy to edit.
abstract class CopyWebApp : DefaultTask() {
    @get:InputFiles abstract val web: ConfigurableFileCollection
    @get:Internal abstract val root: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:Inject abstract val files: FileSystemOperations

    @TaskAction
    fun copy() {
        files.sync {
            from(root) { include("index.html", "css/**", "js/**") }
            into(out)
        }
    }
}

val copyWebApp = tasks.register<CopyWebApp>("copyWebApp") {
    val top = rootProject.layout.projectDirectory.dir("..")
    root.set(top)
    web.from(top.file("index.html"), top.dir("css"), top.dir("js"))
}

androidComponents {
    onVariants { it.sources.assets?.addGeneratedSourceDirectory(copyWebApp, CopyWebApp::out) }
}
