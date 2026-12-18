import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';

export function localDB(filename=':memory:') {
 const sqlite=new DatabaseSync(filename);
 const journal=JSON.parse(fs.readFileSync('drizzle/meta/_journal.json','utf8'));
 for(const {tag} of journal.entries){
  sqlite.exec(fs.readFileSync(`drizzle/${tag}.sql`,'utf8').replace(/--> statement-breakpoint/g,''));
 }
 return {
  sqlite,
  prepare(sql){
   const statement=sqlite.prepare(sql);
   return {bind(...values){
    return {
     async first(){return statement.get(...values)||null;},
     async run(){return statement.run(...values);},
     rows(){return statement.all(...values);}
    };
   }};
  },
  async batch(statements){
   sqlite.exec('BEGIN');
   try{
    const results=statements.map(stmt=>({results:stmt.rows()}));
    sqlite.exec('COMMIT');
    return results;
   }catch(error){
    sqlite.exec('ROLLBACK');
    throw error;
   }
  }
 };
}
