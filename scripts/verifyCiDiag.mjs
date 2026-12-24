// TEMP diagnostic wrapper: runs original verify chain, surfaces failures as annotations.
import {spawnSync} from 'node:child_process';
const orig='node scripts/verifySiteSearch.js && node scripts/verifyNoBundledSecrets.js && node scripts/verifyCheckout.js && npm run -s test:community && node scripts/verifyAdsenseQualityGate.js && node scripts/verifyContentPatches.js && node scripts/verifyPseoContent.js --strict && node scripts/verifyPseoGuardrails.js --strict && node scripts/verifyArticleRewrite.js && node scripts/verifyCloudflarePages.js && node scripts/verifyRepoDraftLinks.js && node scripts/verifyTitleHeadingYears.js && node scripts/verifyMetaManifest.js && node scripts/verifyBuild.js && node scripts/verifyHomepageOptionA.mjs && node scripts/verifyThemeToggle.js && node scripts/verifySupportCoffee.js && node scripts/verifySitemapOrphans.js && node scripts/verifySeedFreshness.js && node scripts/verifyChunkReload.js && node scripts/verifyMobilePerf.js && node scripts/verifyToolDeepLinks.js && node scripts/verifyMotionSystem.js && node scripts/verifyListMarkers.mjs && node scripts/verifyToolsHubNewest.mjs';
const r=spawnSync(orig,{shell:true,encoding:'utf8',maxBuffer:64*1024*1024});
process.stdout.write(r.stdout||''); process.stderr.write(r.stderr||'');
if(r.status!==0){
 const lines=((r.stdout||'')+'\n'+(r.stderr||'')).split('\n').filter(l=>/FAIL|❌|Error|error/.test(l)).slice(-15);
 for(const l of lines) console.log('::error::VERIFYDIAG '+l.replace(/%/g,'%25').slice(0,400));
}
process.exit(r.status??1);
