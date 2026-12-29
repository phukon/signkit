import { on } from "node:events";
import { emitKeypressEvents, type Key } from "node:readline";
import { stdin, stdout } from "node:process";
import type { Ask } from "./manage";

const actions: [string,string,string[],string?][] = [
  ["Doctor","Check signing health",["doctor"]],
  ["Configuration","Inspect effective Git settings",["config"]],
  ["OpenPGP keys","List available signing keys",["keys","list"],"openpgp"],
  ["SSH keys","List identities in the agent",["keys","list"],"ssh"],
  ["Setup OpenPGP","Choose a key and review changes",["setup"],"openpgp"],
  ["Setup SSH","Choose an agent identity",["setup"],"ssh"],
  ["Undo","Review the last recovery point",["undo"]],
  ["Verify","Sign a temporary test commit",["verify"]],
  ["History","View saved configuration changes",["history"]],
];
type Run = (command:string[], format:string|undefined, ask:Ask, display:(lines:string[])=>void)=>Promise<number>;

function wrap(line:string,width:number){
  const rows:string[]=[];
  let row="", size=0;
  for(const char of line){
    const n=Bun.stringWidth(char);
    if(size+n>width){ rows.push(row); row="";size=0; }
    row+=char;size+=n;
  }
  return [...rows,row];
}

export async function menu(title:string, directory:string, color:boolean, help:string, askLine:Ask, run:Run) {
  if(process.env.TERM==="dumb"){
    while(true){
      console.log(actions.map(([name],i)=>i+1+" "+name).join("\n"));
      const choice=await askLine("Choose 1–9, ? for help or q to quit: ");
      if(!choice||choice==="q")return 0;
      if(choice==="?")console.log(help);
      const action=actions[Number(choice)-1];
      if(action)await run(action[2],action[3],askLine,lines=>console.log(lines.join("\n")));
    }
  }
  const paint=(code:string,text:string)=>color?"\x1b["+code+"m"+text+"\x1b[0m":text;
  let focus=0,scroll=0,limit=0,heading="",status="",answer="";
  let lines:string[]=[];
  let page:"home"|"busy"|"prompt"|"result"="home";
  const small=()=>stdout.rows<14||stdout.columns<36;
  function draw(){
    const clear="\x1b[H\x1b[2J";
    if(small()){stdout.write(clear+"Resize to 36 × 14 or q");return;}
    const width=Math.min(92,stdout.columns-2);
    const margin=" ".repeat(Math.floor((stdout.columns-width)/2));
    const rule=paint("2","─".repeat(width));
    const home=page==="home";
    const path=wrap(directory,width-4).at(-1)!;
    const rows=[paint("1;36","◆ "+title)+paint("2","  /  Git signing"),paint("2",(directory===path?"":"…/")+path),rule];
    const height=Math.min(home?14:20,stdout.rows-6);
    if(home){
      const first=Math.max(0,focus-height+1);
      actions.slice(first,first+height).forEach(([label,hint],i)=>{
        const n=i+first;
        const text=(n===focus?" › ":"   ")+(n+1)+"  "+label.padEnd(18);
        const row=text+(width>=56?hint:"");
        rows.push(n===focus?paint("1;30;46",row.padEnd(width)):row);
      });
    }else{
      rows.push(paint("1;36",heading)+"  "+paint(status==="Error"?"31":"2",status));
      const body=lines.flatMap(line=>wrap(line,width));
      const available=height-(page==="prompt"?2:1);
      limit=Math.max(0,body.length-available);
      scroll=Math.min(limit,Math.max(0,scroll));
      rows.push(...body.slice(scroll,scroll+available).map(line=>{
        if (heading==="OpenPGP keys" && /^(Primary key|    (Signing|Other|Encryption|Authentication) subkey)/.test(line)) return paint("1;36",line);
        if (heading==="Configuration" && line.length>17 && page==="result") return paint("36",line.slice(0,17))+line.slice(17);
        if (/^ *(error  |Expired|Revoked|Disabled)/.test(line)) return paint("31",line);
        if (/^ *(warning  |Private key unavailable)/.test(line)) return paint("33",line);
        if (line.trimStart().startsWith("Available for signing")) return paint("32",line);
        return line;
      }));
      if(page==="prompt")rows.push(paint("36","› "+answer.slice(3-width)+"▏"));
    }
    while(rows.length<height+3)rows.push("");
    const controls=home?(width>=56?"↑ ↓ Move    1–9 Jump    Enter Select    ? Help    q Quit":"↑↓ Move  Enter  ? Help  q Quit")
      : page==="busy"?"Working…":page==="prompt"?"↑↓ Scroll   Enter Submit   Esc Back":"↑↓ Scroll   Enter/Esc Back   q Quit";
    rows.push(rule,controls);
    const top=Math.max(0,Math.floor((stdout.rows-rows.length)/2));
    stdout.write(clear+"\n".repeat(top)+rows.map(row=>margin+row).join("\n"));
  }

  emitKeypressEvents(stdin);
  const keys=on(stdin,"keypress");
  const cancel=Symbol(),quit=Symbol();
  async function next(){
    while(true){
      const event=await keys.next();
      if(event.done)throw quit;
      const [char,key]=event.value as [string,Key];
      if(key.ctrl&&(key.name==="c"||key.name==="d"))throw quit;
      if(key.name==="escape")throw cancel;
      if(small()){if(key.name==="q")throw quit;continue;}
      if(page!=="home"&&(key.name==="up"||key.name==="down")){
        scroll+=key.name==="up"?-1:1;draw();continue;
      }
      return {char,name:key.name};
    }
  }
  async function ask(prompt:string){
    page="prompt";status="Input";lines=prompt.split("\n");answer="";scroll=Infinity;draw();
    while(true){
      const {name,char}=await next();
      if(name==="return"||name==="enter"){
        page="busy";lines=[];status="";draw();return answer.trim();
      }
      if(name==="backspace")answer=answer.slice(0,-1);
      else if(/^[ -~]$/.test(char)&&answer.length<256)answer+=char;
      draw();
    }
  }

  stdin.setRawMode(true);
  stdout.on("resize",draw);
  try{
    stdout.write("\x1b[?1049h\x1b[?25l");
    while(true){
      draw();
      try{
        const {name,char}=await next();
        if(name==="q")break;
        if(page==="result"){
          if(name==="return"||name==="enter")page="home";
          continue;
        }
        if(name==="up")focus=(focus+actions.length-1)%actions.length;
        if(name==="down")focus=(focus+1)%actions.length;
        if(/^[1-9]$/.test(char))focus=Number(char)-1;
        if(char==="?"){heading="Help";lines=help.split("\n");status="";}
        else if(name==="return"||name==="enter"){
          const [label,,cmd,format]=actions[focus];
          heading=label;status="";lines=[];page="busy";draw();
          const code=await run(cmd,format,ask,output=>lines=output);
          status=code===0?"":code===1?"Issues found":"Error";
        }else continue;
        page="result";scroll=0;
      }catch(e){
        if(e===quit)break;
        if(e!==cancel)throw e;
        page="home";
      }
    }
    return 0;
  }finally{
    stdout.off("resize",draw);
    keys.return?.();
    stdout.write("\x1b[?25h\x1b[?1049l");
    stdin.setRawMode(false);stdin.pause();
  }
}
