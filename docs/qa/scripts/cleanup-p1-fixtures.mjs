import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const database=new URL(process.env.DATABASE_URL||'file:missing');
if(database.hostname!=='127.0.0.1'||database.port!=='15432'||database.pathname!=='/pocketly_p0_qa')throw Error('Cleanup is restricted to the isolated QA database');
const root=fileURLToPath(new URL('../../../',import.meta.url));
const require=createRequire(path.join(root,'package.json'));
const {PrismaClient}=require('@prisma/client');const prisma=new PrismaClient();
try{
 const candidates=await prisma.user.findMany({where:{email:{endsWith:'@example.com'}},select:{id:true,email:true,fullName:true}});
 const owned=candidates.filter(user=>/^qa-(browser2|extra-layouts|runtime)-/.test(user.email)||
  (['Nguyễn QA','Admin QA'].includes(user.fullName)&&/^[a-f0-9-]{36}@example\.com$/.test(user.email)));
 const ids=owned.map(user=>user.id);
 const categories=await prisma.auditLog.findMany({where:{adminId:{in:ids},action:'CREATE_DEFAULT_CATEGORY'},select:{targetId:true}});
 const avatarRoot=path.resolve(root,'server/uploads/avatars');
 let files=0;
 for(const name of await fs.readdir(avatarRoot).catch(()=>[])){
  if(!ids.some(id=>name.startsWith('avatar-'+id+'-')))continue;
  const target=path.resolve(avatarRoot,name);
  if(path.dirname(target)!==avatarRoot)throw Error('Unexpected avatar cleanup path');
  await fs.unlink(target);files++;
 }
 await prisma.user.deleteMany({where:{id:{in:ids}}});
 const deleted=await prisma.category.deleteMany({where:{id:{in:categories.map(row=>row.targetId).filter(Boolean)},isDefault:true}});
 console.info(JSON.stringify({removedOwnedQaUsers:ids.length,removedOwnedAvatarFiles:files,removedOwnedDefaultCategories:deleted.count}));
}finally{await prisma.$disconnect();}
