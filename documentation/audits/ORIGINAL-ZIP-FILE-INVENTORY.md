# Original Production Deployment ZIP Inventory

**Archive Reference**: `cpanel-deployment-backup-27mb.ORIGINAL(1).zip`  
**Working Reference Directory**: `billing.patchopt.com/deployment/production-build/`  
**Archive Size**: 29,328,683 bytes (27.97 MB)  
**Archive SHA-256 Checksum**: `582cacee4cc2c2b7cd342a03dd6cfbfcd34d70a15d2906a1e4ed2fc7fec1a4d3`  
**Total Non-Dependency Files**: 252  

---

## 1. High-Level Summary by Category

| Category | Description | Count | Key Files |
| :--- | :--- | :---: | :--- |
| **Root Server Core** | Passenger runner, config, deployment script | 6 | `app.cjs`, `.htaccess`, `package.json`, `cpanel-deploy.sh` |
| **OCR & AI Assets** | Tesseract language model & worker scripts | 18 | `eng.traineddata` (5.2 MB), `worker-script/*` |
| **Media & Branding** | Business logo and authorized signature | 4 | `logo.png`, `Signature.png` |
| **Database Schema** | MySQL schema DDL definition | 1 | `schema.sql` |
| **Frontend SPA Dist** | Vite React 19 production build | 68 | `packages/client/dist/*` |
| **Backend Dist** | Compiled Fastify CJS bundle & scripts | 148 | `packages/server/dist/*` |
| **Extension Archive** | Downloadable Chrome E-Way extension | 1 | `packages/server/public/downloads/gen2k-eway-assistant.zip` |
| **Runtime Dependencies**| Pre-installed production node_modules | 1 directory | `node_modules/` (49 runtime packages) |

---

## 2. Complete File Inventory with SHA-256 Hashes

| Relative Path | Size (Bytes) | SHA-256 Checksum |
| :--- | :---: | :--- |
| `.env.example` | 231 | `55a0341140f727678e1443534cc0185d756c52cec801b368ca5da0dc1a9ca960` |
| `.htaccess` | 1106 | `4714e3ecc5e909c1ad231ac14db2b9ebb1516eaf14c7fe77c8ff608d73b3a298` |
| `app.cjs` | 714 | `76f0a3564b65cb9ef8bd37d0d30ebec97a2a47133459bdf90bd3aa32b5fc5642` |
| `cpanel-deploy.sh` | 4877 | `742f43c5c7c46a6e411ee5b3c746cf373db5602ba6fbed9a05467e906586b83e` |
| `eng.traineddata` | 5199098 | `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747` |
| `logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `node_modules/` | - | `DIRECTORY (2 packages)` |
| `package.json` | 482 | `eb6ef1a25c78f17e3ab845d64e40d2dc7ff93d2628b365fff11948ef413f8c81` |
| `packages\client\dist\assets\api-BXnuw_RJ.js` | 299440 | `cbb11112efa452747ffd4b8ad709448084628d9e5c219b675ca89ca23f99ceca` |
| `packages\client\dist\assets\api-CeehFbqE.js` | 4637 | `983da525d57a07ab8dd0818afef63adee355b0cf24df0a9f91b6efaea26203df` |
| `packages\client\dist\assets\api-V6bn6ARe.js` | 2454 | `bff982942755560a9b53b0fb7b3c443599ad177cbc5d5939feab46eb89b38cec` |
| `packages\client\dist\assets\badge-BvYHOaG-.js` | 911 | `477d6dbb1792415a4ce5bd10180f138b61c7608a12d3931578adc8bf60aa6f64` |
| `packages\client\dist\assets\BillPreviewModal-VbdZriGZ.js` | 786866 | `f881ee717d6d3a4ae477b3bd37e38ef34adefaf5b8608136c2c9d289666bc1ce` |
| `packages\client\dist\assets\building-2-CCQOixm3.js` | 423 | `dd1217ad76359bf0bf8a07f06fd80fad7c1620a833c7f3ba14e6a04d73c4a41e` |
| `packages\client\dist\assets\button-BwhBPqly.js` | 4015 | `7c41a6c4afd9d4da472b83a7f9e3dfb97ad54163e8b2287818bd626e29a18eae` |
| `packages\client\dist\assets\card-Bx-xeso0.js` | 1142 | `886631a92d656d827591ca836a3df320f8f77ea534afef9d02199fcdc2194952` |
| `packages\client\dist\assets\CategoryManagementModals-B_5qGAho.js` | 12839 | `7679545e3ced22c56b2d4449c6156b1a62fab0f8eea44d687ed049c8f35ad9db` |
| `packages\client\dist\assets\chevron-right-BZzx22wF.js` | 170 | `09d7e580426699429359da4b5fa4ab203795dfb6380515a50cf33043a219a821` |
| `packages\client\dist\assets\circle-alert-ki6mk_hn.js` | 315 | `7e7410b30f3e3cd9641427b4fb84d38a39053d5b0803f458a962d640162f1b65` |
| `packages\client\dist\assets\circle-check-DMhV-Z1t.js` | 250 | `b6861865181a23a79d9ccbc80d2f69c7afa9b820f333041031fc39f394bd6394` |
| `packages\client\dist\assets\Combination-Cvmfg0SN.js` | 24032 | `513b283da39e60ec50d1e3d84b4628b534aec548be1b98a9d7b56283acd94feb` |
| `packages\client\dist\assets\copy-C2skaDC5.js` | 276 | `3580e7e173f1959e1f07ed375ec18e76d480f0dc942efcc770d063f78f331c4a` |
| `packages\client\dist\assets\createLucideIcon-ZbYATA1P.js` | 3138 | `f1dc78cba4e8dfa99cb252dc69c1a1f3c6563963bead6369dffb45c7359a3cb4` |
| `packages\client\dist\assets\DashboardPage-BfgLeMIM.js` | 3597 | `26f6398afafd126a72dd9fd1d221ec23f61cba74ebf7ada71fe0389885bad902` |
| `packages\client\dist\assets\DashboardPage-ChAI0_sA.js` | 13200 | `7aa49b713ce479bc191c52d0c6a7138bd88c56e2d5bc6e33b66e6419ca8593ac` |
| `packages\client\dist\assets\DashboardPage-CSq99J8I.js` | 3560 | `7c6c2a023931176480f9fddbd3249bd961f501024828a191c99894cf4e835612` |
| `packages\client\dist\assets\DeleteAllConfirmDialog-CMjFKoSp.js` | 59968 | `69dfee4a87a15914cee348a0c6398624c031f8ed51efbae47df3c82c41858997` |
| `packages\client\dist\assets\DeletePasswordConfirmDialog-nlMkDr8N.js` | 4662 | `3bad38649e418b9c1bb5b7057a05dd9487e1f30584f5859042df2c749b59174d` |
| `packages\client\dist\assets\dist-C-nQPJwk.js` | 641 | `2d5da2730dc9ba4a962167fb5d4535357a64ca2300557ccae985b7a027603f1e` |
| `packages\client\dist\assets\entry-CSbRqDn6.js` | 71035 | `e7ea9ee9a7044fc3b0b315317527aea30d606a7c18ae1fb54cedf67f6e3cd4b0` |
| `packages\client\dist\assets\entry-Drelapbb.js` | 60823 | `8b847aa8dde55c3fa6e1995e8611b805bb4d4652a3792e7759c68d79946df09a` |
| `packages\client\dist\assets\entry-lCAPXMnK.js` | 38245 | `9acfc0f45613f3ca96bec6ca0ba1b7c5605f69c1c6f3e391bbe6f36ee95fbc0a` |
| `packages\client\dist\assets\entry-xvhAJ6Jv.js` | 60365 | `35c6849a08f56ededa901c8a03145a3d2b775835c2304aaf50bb05540b07b94f` |
| `packages\client\dist\assets\EwayBillPreparationSheet-DkN9vBB0.js` | 25346 | `877e04365ffdd650c7befd42f2ff83a3365d460bc627f03ea68b0b84a8c73d6a` |
| `packages\client\dist\assets\EwayGeneratePage-Ds2khL-R.js` | 83743 | `7450cd91c56a82d36decb8559c00962c5adc68c9403ebf5541f2ed7be916a764` |
| `packages\client\dist\assets\EwayHistoryPage-Dd01K8pE.js` | 34664 | `fc192c97655ea67355ece4396c1bba4c7876e7495b16a64724f36e94704c935c` |
| `packages\client\dist\assets\file-chart-column-increasing-CbvDQfPB.js` | 474 | `d009ccd9b9489d1de237603808bcfaafb5453374ce4980b871a8868fe4d44bb0` |
| `packages\client\dist\assets\floating-input-Cg8GV7Q6.js` | 3485 | `eee0a73577b4450c1f19a5ed41a13c4b1c8e23235daaac1db25921a11a0ffacb` |
| `packages\client\dist\assets\history-BDjXEy-A.js` | 17995 | `e6535bca3aae85033ba402bdda70527f2492ce3da1eee9964018bdded12b7381` |
| `packages\client\dist\assets\history-BIhaZNYX.js` | 9927 | `0c627c63ef2a425fbb6d9633d3343b53c147fea024b31e3a2d664653a1cf61da` |
| `packages\client\dist\assets\history-TWBs6ODt.js` | 14441 | `39ce77b278a27172516d6e82134f78396e7d2b9aec0bd401db29956812174683` |
| `packages\client\dist\assets\HistoryFilterBar-0BELGSaA.js` | 9068 | `28d0f92775af3b28b6977ae017700f87828bd3093b049a01c218a69af40da684` |
| `packages\client\dist\assets\html2canvas-Coq2WoSo.js` | 199485 | `0a2247044095f2602a8a053a2e0229dda3479810219ae6993f8c42754eff1577` |
| `packages\client\dist\assets\index-BT6GZDjP.css` | 128936 | `e540ef927b1addd4dcfff70ee6fab34d945e309db60897b7f6b0d56dcf42b99b` |
| `packages\client\dist\assets\index-QeXoWYxK.js` | 508980 | `881b231ac48c53f79e8020066cdc49ada4a2ab7ae159b882b2a633e23778db5a` |
| `packages\client\dist\assets\index.es-C4sJZasX.js` | 151422 | `9d94529512fd8423596f54a42733318cbf84b21cbfe8b51ad0e4ab3ea30c77ec` |
| `packages\client\dist\assets\info-BrTVlUV8.js` | 244 | `8059bdf2fa9c825495444abfa3e40b421f141a4b95a03e52d5024b2b8ec469af` |
| `packages\client\dist\assets\itemTableKeyboardNav-8hOtG8du.js` | 113263 | `874ca582b9f8c3060ac20c3f410ed7674195394ecae8975668b622d57922c2c5` |
| `packages\client\dist\assets\label-CKqiN54K.js` | 16255 | `9bbf0e814c0b5fba3bae0314d8372cc99f9ed4ba3dff153f4b6eeb30d04687fa` |
| `packages\client\dist\assets\loader-circle-3_wI_fTh.js` | 205 | `da84b2565e7fc1165b6d256f4c5f9bba78dbb977c1b4e1c1bae02a3d50524ca2` |
| `packages\client\dist\assets\login-DVxiqII2.js` | 2293 | `7731ab5859ab80ff333671d1d31c33009c97ccd7d8037bc4ee3022db13d0ce6c` |
| `packages\client\dist\assets\logo-BJTqnSDV.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `packages\client\dist\assets\message-square-BwheUbOk.js` | 273 | `db917107fcfcd64b103b0eec07f706846206b6da016511b1b53e4afc1e62ca31` |
| `packages\client\dist\assets\page-BErN_76M.js` | 4253 | `824c60e51066a2db49652e00d81b47ab866b53bceb21a29f39f2f64aca877bd1` |
| `packages\client\dist\assets\page-Ca11qRmQ.js` | 5261 | `6438e80c9a6b441ea12e5ff4f9c8a3bee03efd9102372d9c3c27f477185a2d4a` |
| `packages\client\dist\assets\page-CfLYe1-u.js` | 16121 | `3dc7042466ad6af23850635a39db6e8cf906c34367c0919d6024a0bdd5a65e9d` |
| `packages\client\dist\assets\page-glONyjW-.js` | 386045 | `0459be259b6cd81e4534ab28ce9985f0d50cd016f568b352aa0d23c0a72023f9` |
| `packages\client\dist\assets\page-jaSyhjUm.js` | 30261 | `60f8bc91da72ef768195db86caf131c1d216ec5b425fe37b77cd55701f590bdb` |
| `packages\client\dist\assets\page-WHuTtGSU.js` | 41204 | `2c94d810a3fa947bd1ef69d9c37e4adc4e30295f795cf0cfb8fb1d83a860f8e2` |
| `packages\client\dist\assets\page-YxPZSRun.js` | 26653 | `f210bde9b60fb72ff3006a77107d19e295d3a0415598f4e2152156451f847782` |
| `packages\client\dist\assets\PageHeader-B5qkwvAz.js` | 1423 | `311e9d9c9763cdd91ac529dd3d3cfb5733ce18461b92c16ccbba96f03da69db0` |
| `packages\client\dist\assets\PortalTransferModal-DM_KeccY.js` | 20905 | `4c5ba58f22f2a203085cdee946c7cddd9f5a8c2afd81b4703da4d837316b85f9` |
| `packages\client\dist\assets\purify.es-7fJ1DZ6H.js` | 26928 | `d7e76fbb1a79d06a553e42dbdb5584a0eda9bdeae4f8364db79334fb96a7746f` |
| `packages\client\dist\assets\rolldown-runtime-hePW80VL.js` | 716 | `580ad8c58061a4dde99bde0a56905e382f0568516ee2f5b84dbfb52085709021` |
| `packages\client\dist\assets\rotate-ccw-clock-BwS5gKP5.js` | 306 | `30e40c73a84396f8136a64621cf0cd8b0480bc733a7e70aa0b83d1a4bb579824` |
| `packages\client\dist\assets\save-Cj3Wd-aD.js` | 367 | `749c3bac4473fb8323a45c0e4da2bdd45d4e86bcd0b44455a64d0c8ad1bda70f` |
| `packages\client\dist\assets\schemas-BA2f8Vw1.js` | 137900 | `017c02f5442f6efbefca2a49953c790d9ea751921527ba8feb61ea7c3171eb38` |
| `packages\client\dist\assets\select-sIXj5GNs.js` | 24673 | `8bd6ee0fcb850225a22c2d805748ae2f6c0092ab7d2e0e959432f56e110fa9ec` |
| `packages\client\dist\assets\send-B_A2tbSO.js` | 681 | `ed23a283500f79717b0f3773ec5eb7369620d0bd14ec58332435a0faa41f5c38` |
| `packages\client\dist\assets\setup-CGuHVH2t.js` | 2780 | `8bf24e3d74677b5b41c8e4be6f91f8c470808d97f7942f000b4fef761d548d8b` |
| `packages\client\dist\assets\share-2-CNWZNOpo.js` | 397 | `c0dca9ac119bd70bea1a7cb4810bcaa4028cb50365bd8a64bb07ccefb35597f5` |
| `packages\client\dist\assets\shield-check-BJlECLn-.js` | 360 | `b03609c0c3c684baedd53f77385e9eac7f32f6d6ac792ad47d6722fe9441e3c6` |
| `packages\client\dist\assets\Signature-fhPEGAr8.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `packages\client\dist\assets\skeleton-5t18NH0Z.js` | 183 | `7d92c696f59806d1d09e0e4be2280f8cd5f83d611f22427233279d55315d2a6f` |
| `packages\client\dist\assets\square-pen-DT0QZdYE.js` | 400 | `97f037fc0ff363284db27a98e16c96312b3a579991829bd13481bf7b88309e72` |
| `packages\client\dist\assets\switch-C7ZUlKSo.js` | 4779 | `0aa9ec5b11dded7646de882182451a68e89010570d144c35417f6e65a8a7c774` |
| `packages\client\dist\assets\tamilFontBase64-Hz1R8ZzG.js` | 508194 | `8241e4c089d74852f34c7bcf4c0ad902da65ce094382e360a83efe6e86d99d65` |
| `packages\client\dist\assets\trash-KofGkySx.js` | 802 | `5bb2271faf84f34db2a6b1fe4aee0ba709a3eb26595aded042e71aca17227076` |
| `packages\client\dist\assets\use-toast-C4mm34_q.js` | 12273 | `b91e41f132304d265c59c1404d97f521080c7ed4aa2021a4c9ec131e4911f6e6` |
| `packages\client\dist\assets\useHistoryFilterSort-DoqM8wfR.js` | 2925 | `31e250d64223a1df50a9cb605a241edc22a5c4b8d58b272e67a91cdbf68c592a` |
| `packages\client\dist\assets\utils-Bna2RKSb.js` | 36087 | `cd7fb43fd8414ac98f4e91de64fef5eacf8fc2d24f255975ed2879f839b918da` |
| `packages\client\dist\assets\wallet-CPePRslP.js` | 326 | `5be5c17c59b817d8135b7b4b4f58f7d936de2a20c33bb631483615ba0564d038` |
| `packages\client\dist\assets\zod-RkIwp4dJ.js` | 32205 | `d14c445e6c7dcea31d93213c72304c8bc14639812e77b4dfab9e2569a7cc85f0` |
| `packages\client\dist\downloads\gen2k-eway-assistant.zip` | 18604 | `b0ce10f822f3d7f79ee186e29dae25f94092e215b9336487d56f72c7e004109b` |
| `packages\client\dist\favicon.svg` | 9522 | `61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66` |
| `packages\client\dist\fonts\NotoSansTamil-Bold.ttf` | 77756 | `abecad237d6cf136b8d72012e435a3bcbab48c8232f57a65ed353024486ce3f9` |
| `packages\client\dist\fonts\NotoSansTamil-Regular.ttf` | 77724 | `0d36491d4b3b945d1b4d1258755e79b67cc6fffd9614531bf17fbfe532bd55f8` |
| `packages\client\dist\icons.svg` | 5031 | `b45fa506195cfcdef406ba9f0c77b36ddc1a7c224040926ec70abc2fdea7b93a` |
| `packages\client\dist\index.html` | 2180 | `7a681084af96c9a384c7c06960f73813c09dd41d76cf864c9fb042921758e57e` |
| `packages\client\dist\logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `packages\client\dist\quotation-bg.png` | 1080898 | `7abcfac72f5450c414c90026d69c5038811b7a67339c348d7bd778ab5cc4dbb3` |
| `packages\client\dist\Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `packages\extension\background.js` | 941 | `d0a9e19170c0a93f933c3b5c462dcd64a84d40974c081b68d321ecf77779f1eb` |
| `packages\extension\billing-bridge.js` | 1716 | `b5ecb96eda80a160f9d8b766da913d80e7b5d3d204063a0460d39c2db930924b` |
| `packages\extension\content.css` | 9793 | `4b2050cea585b373d327953c323724d273f21391d3970090f0e3dadc2cbf3f85` |
| `packages\extension\content.js` | 42063 | `1585a195173ba09a4ce6f7d93b741de86d9473b02d194053fa4a7f697d3fabd2` |
| `packages\extension\manifest.json` | 1055 | `53097429e39f98479052b516683bfd2c8f07c73e88a0dbed67673ad865b6048c` |
| `packages\extension\popup.html` | 2432 | `f0fdf65aa52bc21542ea04019a11fd4b8484d0718648ad8de64501477a0c330a` |
| `packages\extension\popup.js` | 1536 | `36ea7d347ba67de3e27968427de52aa088a4ffd6ac804c06cd9b99a1581d04fd` |
| `packages\extension\README.md` | 3840 | `8730d4a497251887f807c40658980ef96998b91947236c99c72b6fa5ae659425` |
| `packages\server\dist\bundle.cjs` | 4794598 | `be2d1d0bf6b46de5b0becc39f82441bb858636f7e37a9d9bc67c45fea5a78575` |
| `packages\server\dist\cpanel-setup-db.cjs` | 1784302 | `bdb69682140367d497187d327c3edbf228c1a70d97e3a6bd740a2020f28f2642` |
| `packages\server\dist\db\connection.d.ts` | 300 | `0ece8039ac580ad0290e11b95cc4e3daf63b26c9363ade03c13685b6ae406c81` |
| `packages\server\dist\db\connection.d.ts.map` | 283 | `2c5e381cddbf1b63cf8c4b926a4130d7dab77e7a6e31e4c4eba023d71b2d80e8` |
| `packages\server\dist\db\connection.js` | 3819 | `fe621a9a2f7edf286242e2b4fbbf7db40ebdc807e9d684598a3c6202b15ebad5` |
| `packages\server\dist\db\connection.js.map` | 3791 | `28053361b3310addc272df8992441a80e5c6126732576d1ffce963e8f564604f` |
| `packages\server\dist\db\schema.d.ts` | 163308 | `02cda2833649d1c1741c678199bdcb8be53be32618014d70af7ca6fdf5c9c1e4` |
| `packages\server\dist\db\schema.d.ts.map` | 5725 | `f10d68e36da231c1f10dfd2d4e3322f1c5cc074b6ec8bd4cba3fc0c504bb42d3` |
| `packages\server\dist\db\schema.js` | 19876 | `6004e2b89a022af4f4be11d11e2b87529db358dff70f3240dc35f9b750b092ac` |
| `packages\server\dist\db\schema.js.map` | 23608 | `ddd5243f61be003b637561506f8a1088ac8afc211cddc41274bca0a3d009b9b1` |
| `packages\server\dist\eng.traineddata` | 5199098 | `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747` |
| `packages\server\dist\index.d.ts` | 46 | `f667f6b1d66ba55f0dcd27f5ff050063fecfe289bad00e8c5d48344a775c1439` |
| `packages\server\dist\index.d.ts.map` | 104 | `ed0c415f672448fd3d813cc929c78d1e24412d4a0e1e47e42e17cb67a67f08da` |
| `packages\server\dist\index.js` | 23 | `13a74c59d051b38afaf1ed9d77c3c0d696cbb676b87069b2eb9b853e80e77d27` |
| `packages\server\dist\index.js.map` | 39743 | `9f341d2547cae6f96a777d8ed828be61a20bdb683c357670b9bdd66d9c42a268` |
| `packages\server\dist\lib\invoiceExtractor.d.ts` | 3741 | `2e0c3f847d6b7f987026e2c49acf8d14493857d05eb32bc0e8978b2f7669e259` |
| `packages\server\dist\lib\invoiceExtractor.d.ts.map` | 3788 | `bdf25263e18f55ef0b7f6dd856f8e598d89028b911498b4ae368d13c89792f0e` |
| `packages\server\dist\lib\invoiceExtractor.js` | 41423 | `3c7aba4cca536e35b6ffe050ecab153a57883d35aeea867582e7c2eb7c3158cd` |
| `packages\server\dist\lib\invoiceExtractor.js.map` | 36965 | `4b8ecd7ac37a14a7d7893ed9bf03377fb9d0f37ccb9415663b021db695d701c2` |
| `packages\server\dist\plugins\auth.d.ts` | 375 | `f87cfcbb9ea4933779a2fc01f5ec7770a7e2f403341a6a9ea32d32baece2618c` |
| `packages\server\dist\plugins\auth.d.ts.map` | 398 | `6832a91bbdeb034bdf1f6e3b2bfb25f5af80c3bdd0e26566f6e759d0c9d83df2` |
| `packages\server\dist\plugins\auth.js` | 2623 | `fbf3e14bc8a80e97443f53d50bb82a69f3b399b9b3941c92d0b2a12497716bed` |
| `packages\server\dist\plugins\auth.js.map` | 2890 | `3ca90e84cf4c451253390c2da607d68f4574627b526492f06a0d7dacc6a6eea7` |
| `packages\server\dist\routes\auth.d.ts` | 138 | `47cbd2f9c2acce6f0c9dff84fe7893a090069a1f3726b784a0e2eec24e9da119` |
| `packages\server\dist\routes\auth.d.ts.map` | 197 | `fb23f14a78d957187df704ee84aa6dd65688f67f8d6be7c47f3292a67302a37e` |
| `packages\server\dist\routes\auth.js` | 8034 | `49d7929fc7b1c9ad6ca21a34c3d293a4003391ca10f73967da419ecdaebd043a` |
| `packages\server\dist\routes\auth.js.map` | 7918 | `9f3bce63de601280ebf2eee265f46dda7e420bea84351ee82b93ccd07b02f000` |
| `packages\server\dist\routes\eway.d.ts` | 138 | `1a4592c30523c792bd8387c00b628194a74a8e16cfa8f8bf7802fc28c8d46020` |
| `packages\server\dist\routes\eway.d.ts.map` | 199 | `822d72214051990ff3dd26d06c7c63a8088d06ff43ebde846de67514ecd285b1` |
| `packages\server\dist\routes\eway.js` | 58006 | `a0c5de59798304b3364ff3713be8fe4cf2dbcadefe8cb18715ca702ce7f3af1d` |
| `packages\server\dist\routes\eway.js.map` | 53454 | `a7c86b94a26b7617f7172f795cb0fbf4211826f2c2d5bccf90a18fdf861c084d` |
| `packages\server\dist\routes\expenses.d.ts` | 145 | `f38978b60f89c07e4d0ba45dc691c5bbe7626c96315358e40986baab48d6ae7e` |
| `packages\server\dist\routes\expenses.d.ts.map` | 206 | `8d867d20dccc056d5211af9a8773874711f845432cd935c4c0ba7398d2a60450` |
| `packages\server\dist\routes\expenses.js` | 22085 | `543e4b5154cab94e13ea794c6e45470ff0016a21594d630e3569180fe2e46170` |
| `packages\server\dist\routes\expenses.js.map` | 20470 | `ca858e884d4efc97398b0a35cacdfb2d679bb22870e7aa520c09477b92176795` |
| `packages\server\dist\routes\inventory.d.ts` | 148 | `1fe901d08fb57f0e46157b6c5490052adc952258dbd20b7042c5514ec9256c18` |
| `packages\server\dist\routes\inventory.d.ts.map` | 209 | `6a58d23958b4212af1801a3173cbdde93988688958bc6c533d9bf4dc3c46a316` |
| `packages\server\dist\routes\inventory.js` | 30705 | `f9fad90f7e5fa444e78693f794ee027e8dd25a7e3a4b9c6f769ba7db02f4cef2` |
| `packages\server\dist\routes\inventory.js.map` | 29151 | `978a339b5baf59ce96b837b5fc8d54a5288026469e59f43ce44a2f0d980ee2de` |
| `packages\server\dist\routes\parties.d.ts` | 142 | `9c6f80c51b89d59446c9a4f2ba1800aca10f0cd723329e37523eef56d3e46419` |
| `packages\server\dist\routes\parties.d.ts.map` | 203 | `92141f341101f0ab6bd9e732a07c59d5cf64a9231cbc5430459c056c8b33b0ac` |
| `packages\server\dist\routes\parties.js` | 7309 | `bc8dcbaff4aa5db02b43affe6c38fd15b837654b05265446c91e2916151dcf74` |
| `packages\server\dist\routes\parties.js.map` | 7382 | `4ad7b69bebef68c20c21c6946edeb4dd4bdb5d67efc7fbd35255835aa3bfe5ba` |
| `packages\server\dist\routes\purchases.d.ts` | 147 | `d93d4c68d1202588c08cc13d86c3a481844734dd8cde79d6b19854912c5af69c` |
| `packages\server\dist\routes\purchases.d.ts.map` | 209 | `fe6eeb216f3da13ecdbdc06eebb17ce57cf7063ffd5e45eda51947dc168b77b3` |
| `packages\server\dist\routes\purchases.js` | 34106 | `db19a3ddefdeab045e49fa19bb1595f3be1869add538c638a039d72fa3bdd752` |
| `packages\server\dist\routes\purchases.js.map` | 31009 | `6e1a904d8d21ddae9b27f34167224d75fde72cd1a2814557514a6cd3a59c5c23` |
| `packages\server\dist\routes\quotations.d.ts` | 242 | `e5ecee7069bb4a8ddde8afabc27ea0500df625f110943fb880b78df7cd79bf0d` |
| `packages\server\dist\routes\quotations.d.ts.map` | 297 | `5a26e813eff9e45303cc0c87ead2f093d9b856dd1e8f22ab6b6ba420d77c0cbf` |
| `packages\server\dist\routes\quotations.js` | 13204 | `bd9417710fadf8e14f1c481b4af3d0061cd8491ae7257b4ce44322da7c5a67a8` |
| `packages\server\dist\routes\quotations.js.map` | 12726 | `7cd4acc4216779657e01a908bfb816fc1ec86f739ad4e08b4313bf2ec17882bc` |
| `packages\server\dist\routes\sales.d.ts` | 140 | `871944678718964504f08b5b52c08c00f656830912745576c7cb44d843bf90a2` |
| `packages\server\dist\routes\sales.d.ts.map` | 201 | `c302a389ea5985c14114ba85754ccbb9d45c37c7698893b877f9d5f0b6428fba` |
| `packages\server\dist\routes\sales.js` | 33887 | `6dddff1cef06cf399962391663c99e2adce16c2e25e53c51c9747d9f6500d8e3` |
| `packages\server\dist\routes\sales.js.map` | 31097 | `8d73fe88bedded162e598c6ed3179f57c0618ddd2c1772b22694ba3e3850c42c` |
| `packages\server\dist\routes\settings.d.ts` | 146 | `270c42fd94def1eca9b480397c54d9a3e852253d565e69e2efa9566385b63e47` |
| `packages\server\dist\routes\settings.d.ts.map` | 205 | `232cbef5628bd1ead901d3a2003eb1d10e2c70d27a13c8f4530ccc79785727e1` |
| `packages\server\dist\routes\settings.js` | 7272 | `642c5e77407050637b01f7a13e5630720b59183dfb7f0e7421579e06b2c63614` |
| `packages\server\dist\routes\settings.js.map` | 7688 | `4b8ddc47e9f35c317b1965c6be7daa23ff617f4fb72df73f5a00fc3e86b13b6e` |
| `packages\server\dist\routes\taxes.d.ts` | 138 | `c12c18b1b6984d97998f47348e18460052d65d3b302a9188355572c2debba901` |
| `packages\server\dist\routes\taxes.d.ts.map` | 199 | `b18795bfc3ec660fccf3ad7f6088a473159392e957174a3e417146851e33bee0` |
| `packages\server\dist\routes\taxes.js` | 20858 | `ff89105fd64979835b846ceb9422f423bbb0f9aea9f813e7481c57ed0708b783` |
| `packages\server\dist\routes\taxes.js.map` | 21007 | `1110fdb503448754f851e81124b185bb1c832061d5ff05fd4ff96b502c7578b6` |
| `packages\server\dist\scripts\add-ponumber-column.d.ts` | 60 | `49969938407a81f73bc3319c1a7f60b3321f9cc1ad52f36c701a0ed587c6af60` |
| `packages\server\dist\scripts\add-ponumber-column.d.ts.map` | 143 | `690b584394c163454664d709ec1cc6d8d7572d1f738518bd7337ed7fba4a684e` |
| `packages\server\dist\scripts\add-ponumber-column.js` | 964 | `a1a1b4c4371ab1d723cd946fff19e103a58513da8863d6f7105fab2c40f05a55` |
| `packages\server\dist\scripts\add-ponumber-column.js.map` | 1135 | `30029efdea0d51f6d233aaff8fe0ed7e5ae95baf9c86e4c83431418f230bd5ef` |
| `packages\server\dist\scripts\add-shipping-columns.d.ts` | 61 | `8f3f402a237876d2aa7a13ad11e458bb71e79b930b9f14d33d418d8710325d2e` |
| `packages\server\dist\scripts\add-shipping-columns.d.ts.map` | 145 | `051c05e8241e3206e9de4c0c59856e7b25a91e2f71bee82941ec9dc3b2431ed5` |
| `packages\server\dist\scripts\add-shipping-columns.js` | 1753 | `e173ae2711b823d84d0cc3b98952106ec53dc884c72345b3af32b80a018caeaf` |
| `packages\server\dist\scripts\add-shipping-columns.js.map` | 1779 | `427c9b77bac9da88608ac40989bd84cbb9229f4ac9ebcc0ae8ce773cdeba5200` |
| `packages\server\dist\scripts\copy-inventory.d.ts` | 55 | `ea595f810a02b6efb9dd932333e04dd1e86f30259e8c4952790184ae9c854521` |
| `packages\server\dist\scripts\copy-inventory.d.ts.map` | 133 | `142f42833a96aa400116760b82fa0cb6f7be69b9165b85fdcd4d508aa4d6a003` |
| `packages\server\dist\scripts\copy-inventory.js` | 1903 | `c6013e5a5591184dd98459704526da0fedf55e8ad4e136ace5a342e2c37c6014` |
| `packages\server\dist\scripts\copy-inventory.js.map` | 1780 | `70c7d3010791f5581baacf8fc84e05a6208ef96e76e8cac1b98869eeec77c93b` |
| `packages\server\dist\scripts\cpanel-setup-db.d.ts` | 56 | `4e6b91963ec1bed73efe12422a8f8377227d6b863cb5a48b7f8b35b6ad2c5f70` |
| `packages\server\dist\scripts\cpanel-setup-db.d.ts.map` | 135 | `e1ec42828e643ecee2d6b0bd25506947245d21195eeaeb73f58be6b7e1689137` |
| `packages\server\dist\scripts\cpanel-setup-db.js` | 19720 | `682bb7eee4d7ad42167b419d11cf58d1fa26bbf6a9c6c472df9884541571504f` |
| `packages\server\dist\scripts\cpanel-setup-db.js.map` | 4973 | `dda90965d40471c081706338fb77560a546dfaf83510dd74272b9a6928d25de8` |
| `packages\server\dist\scripts\migrate_featured.d.ts` | 57 | `464f7c1da04f065b5cd60cea47ee140233414668f3d2d5fb0f8d97105ae56883` |
| `packages\server\dist\scripts\migrate_featured.d.ts.map` | 137 | `d793400208cee57d95bdd1fc24c0673946ed9dc029b0b4f3fb39801dc3e307a8` |
| `packages\server\dist\scripts\migrate_featured.js` | 551 | `ced2e8d34abcd9e05b02f896e4299f55f9faf73763df6719f3a2a092c989ca1d` |
| `packages\server\dist\scripts\migrate_featured.js.map` | 681 | `a348aa5572ccdbe12f4703eabf1ed032fefc27948a1e4817a4b8001f6ba2b365` |
| `packages\server\dist\scripts\reformat-bills.d.ts` | 55 | `033416f7d95ef193cb14f8388ca56bcef68cc3d760bc699e9600bde9e38a4ddc` |
| `packages\server\dist\scripts\reformat-bills.d.ts.map` | 133 | `b72b022e5cfc504333899d069e27ac82b76618c7dbafe880dc2c0e0daeb18810` |
| `packages\server\dist\scripts\reformat-bills.js` | 2129 | `b03bcf89a928869098572cbcfcba5d3daf73a09370d3a0005126ceeb4379f093` |
| `packages\server\dist\scripts\reformat-bills.js.map` | 2770 | `b28304f275c99a39fed676e568aea0fecc8f546c4be5aa0c848b8aaeec89b701` |
| `packages\server\dist\scripts\seed.d.ts` | 84 | `af87ca576afac23204ded81a590192c6d40c5df65d0f4da72659cf3fabd2974f` |
| `packages\server\dist\scripts\seed.d.ts.map` | 138 | `39c90457960839c89ddf5d191071db0de07269b249c9c924f71f693ed7ff3fd4` |
| `packages\server\dist\scripts\seed.js` | 24269 | `3d1a33b4fba2fa7d4e2664376a74230db74462840c4347a13bf768c8359037dc` |
| `packages\server\dist\scripts\seed.js.map` | 19490 | `95be1bee453185ffa4e4d5a6c5b141e803d3368f8d3459b14ed1d08f72176d3e` |
| `packages\server\dist\scripts\test-order-e2e.d.ts` | 55 | `c76c3fc41eee89350e54c6e911477f515138ee262317091abf67478f754f37d7` |
| `packages\server\dist\scripts\test-order-e2e.d.ts.map` | 133 | `8f400e235e0368698c09faa299479b14ece275bd08dc35a56fdbda00630c29c4` |
| `packages\server\dist\scripts\test-order-e2e.js` | 21616 | `f484d9ad6930bb165471245c7e4532c01fb66818e332e03311d35476abb9b53d` |
| `packages\server\dist\scripts\test-order-e2e.js.map` | 18403 | `1ff77e3ebaf586680173c4fc88d304e55361955b9de9d9c24d0e124cf092e0d4` |
| `packages\server\dist\utils\billNumbering.d.ts` | 1241 | `f5c258f438c7732b6df5f8407eaf145a1c3c88e6522a722036c5bb7b821c22d7` |
| `packages\server\dist\utils\billNumbering.d.ts.map` | 1246 | `c5039e8113797e1303e57c9571f7774ebd2d36423e3f5a14f66a4b8829a4637f` |
| `packages\server\dist\utils\billNumbering.js` | 6768 | `1d3b082f296050413a01632c93121f628d81b524cc1207f206b08864fc790725` |
| `packages\server\dist\utils\billNumbering.js.map` | 7754 | `7598f1339e4cfb3dc85042ccea8bbe7ea6ab0617cca28b848782aa2aa1829633` |
| `packages\server\dist\utils\gstCalculator.d.ts` | 678 | `96f070a0aba89c4a3747d6acf3d1f884b0b54dd4a25aac52d68bdfb9cc70f8e8` |
| `packages\server\dist\utils\gstCalculator.d.ts.map` | 405 | `38756bc55a6a0ab9327caf284d258d974081af0f532a418f1bbff692dbc04027` |
| `packages\server\dist\utils\gstCalculator.js` | 1058 | `d4f36d8fe3f7adee769584cb25e6cf71293448f69ce5ee68b7288abf56f64721` |
| `packages\server\dist\utils\gstCalculator.js.map` | 849 | `13384e4e04ced2393c7744a98e14534331018e11b8b702d142903f5224951710` |
| `packages\server\dist\utils\idempotency.d.ts` | 1078 | `d171da2b02e226ccaf9522e5d4e9023322969849c41eeb60eb4bad7e836dfe80` |
| `packages\server\dist\utils\idempotency.d.ts.map` | 619 | `66d4db1b6ee77ee78379f968c2b761234606b86e3f98e08ead999cfa73fde949` |
| `packages\server\dist\utils\idempotency.js` | 7119 | `7619283b1eecd9bc9ac4533011f574bd3f7ea9dd8243dd6de75f1480bfafc492` |
| `packages\server\dist\utils\idempotency.js.map` | 4698 | `f774aea3ad38aa49a67c635176bf66997aa497d3c0e165632d67eed4c894bf0e` |
| `packages\server\dist\utils\repairTamilData.d.ts` | 885 | `fb8f0d60c1ec610ce887ba9273685e1c09497c200dfee172d0b522ee6620313c` |
| `packages\server\dist\utils\repairTamilData.d.ts.map` | 371 | `3a26814c23cbff8629909f8674fde3246ead94b67913eb6dda59d2694d9701f6` |
| `packages\server\dist\utils\repairTamilData.js` | 62702 | `7575ed364f86b8bdc0ea27ece91fafce8385f78a98734d05386ee751c03489fa` |
| `packages\server\dist\utils\repairTamilData.js.map` | 34841 | `7d3b9f934b5259b4eba50983fb73efa427087c1fa9d55beaa433fbfb91d1f4d4` |
| `packages\server\dist\utils\tamilParties.d.ts` | 179 | `0d70d0b139075cf7415c95340ee5d2532edfd2bf6eac00885588a0ff5aacd519` |
| `packages\server\dist\utils\tamilParties.d.ts.map` | 245 | `aa79031ee0ccef1b6f7cd32aa0c3a983fd9870ed010dcb38b1fcf5481e97b932` |
| `packages\server\dist\utils\tamilParties.js` | 6017 | `b241ba1194398f87af46611c6525ef4ff6aa3b68626a8345b351ace7e48ffce1` |
| `packages\server\dist\utils\tamilParties.js.map` | 3082 | `e2214f75e091eea4b64a1a4b13747c5cb7c433df293fa2f331dd359ea70d3560` |
| `packages\server\dist\worker-script\browser\cache.js` | 227 | `7d6355676f282e48ba6c95242880ec6131570e21258f2cb7b8d23a1406b8247b` |
| `packages\server\dist\worker-script\browser\getCore.js` | 2682 | `1b02ae0477af3201147c7ba4ac8f19248940b8e185a38f1f1e9f97a017280412` |
| `packages\server\dist\worker-script\browser\gunzip.js` | 62 | `91228afc0954f53c64e4428017dd0764ae51435164c17dcf4098e2b077431789` |
| `packages\server\dist\worker-script\browser\index.js` | 676 | `ed824cc16d15782a2764cb6264fb5f677c60d5bde92d03f7ab0537b3d818027c` |
| `packages\server\dist\worker-script\constants\defaultOutput.js` | 307 | `0bbce30ab5af59468849e19fa3ec01caf93e7a0760cb69b2a8955ee6d17d3909` |
| `packages\server\dist\worker-script\index.js` | 18777 | `a5759d6d3d8beda31134dd041e2d3482b3adf26b6da4a3e7da9b1c5379114268` |
| `packages\server\dist\worker-script\node\cache.js` | 410 | `815947619b583b3bbe91cab4aa9825db0987e26f8dc762e14a11c592eb70dbbd` |
| `packages\server\dist\worker-script\node\getCore.js` | 1334 | `139e22c350e002fd3794d32a850fc45f5593ee66f9160d70df5fd492bcbec4cb` |
| `packages\server\dist\worker-script\node\gunzip.js` | 60 | `aa725afcefa41fd181f6ddf9e1d228c5174e1e40c87c2c359b0b35b3d4b58f98` |
| `packages\server\dist\worker-script\node\index.js` | 771 | `a973c23ce067bc752c0bf602297eac843098e531ac03f3ea34cdf694326a6d02` |
| `packages\server\dist\worker-script\utils\arrayBufferToBase64.js` | 1857 | `b8ef005b926588a88dbe3d7f61a2d00c817842578131c180ee1e9c5ada8d4ae1` |
| `packages\server\dist\worker-script\utils\dump.js` | 2972 | `09a7e2585627056d48e5ae0facf77cd21a97fcd8219f0ca6abd21065d157ad9f` |
| `packages\server\dist\worker-script\utils\setImage.js` | 1188 | `608f928a37d0c456ef60ec3a6b1e9b17acc14ce3363fb39fed138aba7208490c` |
| `packages\server\public\downloads\gen2k-eway-assistant.zip` | 18604 | `b0ce10f822f3d7f79ee186e29dae25f94092e215b9336487d56f72c7e004109b` |
| `packages\server\public\logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `packages\server\public\Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `packages\server\public\uploads\logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `packages\server\public\uploads\Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `public\eng.traineddata` | 5199098 | `5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747` |
| `public\logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `public\Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `public\uploads\logo.png` | 119976 | `4581255003b6baedafcb8ca60040738650728052b6b1dc08d6f84f0049d1dee2` |
| `public\uploads\Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `schema.sql` | 14528 | `3750c0324ac08e1a71880bd569d4c3da69661ffc10aad8937ca2d5fd72db162a` |
| `Signature.png` | 23452 | `81eced61d32880f956e5a8be116e1ef24c6e59f1d71f5682fea07022e4a01f99` |
| `worker-script\browser\cache.js` | 227 | `7d6355676f282e48ba6c95242880ec6131570e21258f2cb7b8d23a1406b8247b` |
| `worker-script\browser\getCore.js` | 2682 | `1b02ae0477af3201147c7ba4ac8f19248940b8e185a38f1f1e9f97a017280412` |
| `worker-script\browser\gunzip.js` | 62 | `91228afc0954f53c64e4428017dd0764ae51435164c17dcf4098e2b077431789` |
| `worker-script\browser\index.js` | 676 | `ed824cc16d15782a2764cb6264fb5f677c60d5bde92d03f7ab0537b3d818027c` |
| `worker-script\constants\defaultOutput.js` | 307 | `0bbce30ab5af59468849e19fa3ec01caf93e7a0760cb69b2a8955ee6d17d3909` |
| `worker-script\index.js` | 18777 | `a5759d6d3d8beda31134dd041e2d3482b3adf26b6da4a3e7da9b1c5379114268` |
| `worker-script\node\cache.js` | 410 | `815947619b583b3bbe91cab4aa9825db0987e26f8dc762e14a11c592eb70dbbd` |
| `worker-script\node\getCore.js` | 1334 | `139e22c350e002fd3794d32a850fc45f5593ee66f9160d70df5fd492bcbec4cb` |
| `worker-script\node\gunzip.js` | 60 | `aa725afcefa41fd181f6ddf9e1d228c5174e1e40c87c2c359b0b35b3d4b58f98` |
| `worker-script\node\index.js` | 771 | `a973c23ce067bc752c0bf602297eac843098e531ac03f3ea34cdf694326a6d02` |
| `worker-script\utils\arrayBufferToBase64.js` | 1857 | `b8ef005b926588a88dbe3d7f61a2d00c817842578131c180ee1e9c5ada8d4ae1` |
| `worker-script\utils\dump.js` | 2972 | `09a7e2585627056d48e5ae0facf77cd21a97fcd8219f0ca6abd21065d157ad9f` |
| `worker-script\utils\setImage.js` | 1188 | `608f928a37d0c456ef60ec3a6b1e9b17acc14ce3363fb39fed138aba7208490c` |
