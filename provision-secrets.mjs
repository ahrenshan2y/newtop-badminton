import fs from 'node:fs';import crypto from 'node:crypto';
const password=crypto.randomBytes(18).toString('base64url'),sessionSecret=crypto.randomBytes(48).toString('base64url');
const directory='C:/Users/Newtop/Documents/Codex/2026-12-01/zhi/outputs';fs.mkdirSync(directory,{recursive:true});
fs.writeFileSync(directory+'/NEWTOP共享编辑口令.txt','NEWTOP牛刀铺国际羽毛球锦标赛\n\n共享编辑口令：'+password+'\n\n网站右上角「开启协作编辑」→填写自己的姓名和本口令。\n请只把口令发给需要修改赛果和选手资料的同事。其他人无需口令即可查看网站。\n编辑会话在当前标签页内有效，8小时后需重新登录。\n\n管理提示：请定期导出完整备份。头像、简介、比分和积分由所有同事共用。\n');
process.stdout.write(JSON.stringify({password,sessionSecret}));
