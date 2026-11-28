plugins {
    java
}

group = "app.playmn"
version = "0.6.0"

repositories {
    mavenCentral()
    maven("https://repo.papermc.io/repository/maven-public/")
}

dependencies {
    compileOnly("io.papermc.paper:paper-api:1.21.4-R0.1-SNAPSHOT")
}

java {
    toolchain.languageVersion.set(JavaLanguageVersion.of(21))
}

tasks.processResources {
    filesMatching("plugin.yml") { expand("version" to project.version) }
}

tasks.jar {
    archiveFileName.set("playmn-link-paper-${project.version}.jar")
}

dependencies {
    testImplementation("org.junit.jupiter:junit-jupiter:5.11.4")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
    testImplementation("com.google.code.gson:gson:2.11.0")
}

tasks.test {
    useJUnitPlatform()
    // Integration tests need a running API: `npx wrangler dev` (see plugin/README.md).
    // Pass every -Dplaymn.* setting (api, code, banned, buyer) through to the test JVM.
    for (name in listOf("playmn.api", "playmn.code", "playmn.banned", "playmn.buyer", "playmn.ranked")) systemProperty(name, System.getProperty(name) ?: "")
}
