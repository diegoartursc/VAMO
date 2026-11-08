/**
 * Assina o build release do Android com a chave de envio (upload key) da VAMO.
 *
 * A pasta android/ é gerada de novo a cada prebuild, então a assinatura entra
 * por este plugin. A chave e as senhas NUNCA ficam no repositório: vêm de
 * ~/.gradle/gradle.properties (criado por scripts/android-keystore.sh):
 *   VAMO_UPLOAD_STORE_FILE, VAMO_UPLOAD_STORE_PASSWORD,
 *   VAMO_UPLOAD_KEY_ALIAS, VAMO_UPLOAD_KEY_PASSWORD
 * Sem essas propriedades, o release continua assinado com a chave de debug
 * (serve para testar no celular, não serve para a Play Store).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const HAS_KEY = "project.hasProperty('VAMO_UPLOAD_STORE_FILE')";

const RELEASE_SIGNING = `
        release {
            if (${HAS_KEY}) {
                storeFile file(VAMO_UPLOAD_STORE_FILE)
                storePassword VAMO_UPLOAD_STORE_PASSWORD
                keyAlias VAMO_UPLOAD_KEY_ALIAS
                keyPassword VAMO_UPLOAD_KEY_PASSWORD
            }
        }`;

function applySigning(gradle) {
    if (gradle.includes('VAMO_UPLOAD_STORE_FILE')) return gradle;

    const [head, tail] = gradle.split(/buildTypes\s*\{/);
    if (tail === undefined || !/signingConfigs\s*\{/.test(head)) {
        throw new Error('withReleaseSigning: build.gradle sem signingConfigs/buildTypes no formato esperado.');
    }
    const newHead = head.replace(/signingConfigs\s*\{/, (m) => m + RELEASE_SIGNING);
    const newTail = tail.replace(
        /(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        `$1signingConfig ${HAS_KEY} ? signingConfigs.release : signingConfigs.debug`,
    );
    if (newTail === tail) {
        throw new Error('withReleaseSigning: não achei o signingConfig do release em build.gradle.');
    }
    return `${newHead}buildTypes {${newTail}`;
}

module.exports = function withReleaseSigning(config) {
    return withAppBuildGradle(config, (cfg) => {
        cfg.modResults.contents = applySigning(cfg.modResults.contents);
        return cfg;
    });
};

module.exports.applySigning = applySigning;
