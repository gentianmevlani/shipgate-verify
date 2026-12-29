import{createHash as se}from"node:crypto";import{existsSync as K}from"node:fs";import{dirname as ae,resolve as oe}from"node:path";import{fileURLToPath as Y,pathToFileURL as W}from"node:url";export const WHOLESTACK_ISL_CORE_PATH=process.env.WHOLESTACK_ISL_CORE_PATH||"";const le=ae(Y(import.meta.url));export const ISLX_KERNEL_PATH=oe(le,"../kernel/index.mjs");let A=null,N=null;try{if(K(ISLX_KERNEL_PATH)){const e=await import(W(ISLX_KERNEL_PATH).href);typeof e.compileExecutableIslx=="function"&&(A=e)}}catch(e){N=e?.message||String(e)}export async function ensureKernelLoaded(){if(A)return A;try{if(K(ISLX_KERNEL_PATH)){const e=await import(W(ISLX_KERNEL_PATH).href);if(typeof e.compileExecutableIslx=="function")return A=e,N=null,A}}catch(e){N=e?.message||String(e)}return null}export function parseImplementationViaKernel(e,{domain:t="Unknown"}={}){return!e||typeof A?.parseImplementation!="function"?null:A.parseImplementation(e,{domain:t})}export function getKernelBridgeStatus(){return{available:!!A?.compileExecutableIslx,path:ISLX_KERNEL_PATH,error:N}}export function extractImplementationBlock(e){if(typeof A?.extractImplementationBlock=="function")return A.extractImplementationBlock(e);const t=String(e||""),r=t.length;let n=0,a=-1,i=-1;for(;n<r;){const o=t[n],v=t[n+1];if(o==="/"&&v==="/"){for(n+=2;n<r&&t[n]!==`
`;)n++;continue}if(o==="/"&&v==="*"){for(n+=2;n<r&&!(t[n]==="*"&&t[n+1]==="/");)n++;n+=2;continue}if(o==='"'||o==="'"){const h=o;for(n++;n<r&&t[n]!==h;)t[n]==="\\"&&n++,n++;n++;continue}if(t.slice(n,n+14)==="implementation"&&(n===0||!/[A-Za-z0-9_]/.test(t[n-1]))&&(n+14>=r||!/[A-Za-z0-9_]/.test(t[n+14]))){let h=n+14;for(;h<r&&/\s/.test(t[h]);)h++;if(t[h]==="{"){a=n,i=h;break}}n++}if(a===-1||i===-1)return{pureIslSource:t,implementationSource:"",hasImplementation:!1};let d=0,s=-1,u=i;for(;u<r;){const o=t[u],v=t[u+1];if(o==="/"&&v==="/"){for(u+=2;u<r&&t[u]!==`
`;)u++;continue}if(o==="/"&&v==="*"){for(u+=2;u<r&&!(t[u]==="*"&&t[u+1]==="/");)u++;u+=2;continue}if(o==='"'||o==="'"){const h=o;for(u++;u<r&&t[u]!==h;)t[u]==="\\"&&u++,u++;u++;continue}if(o==="{")d++;else if(o==="}"&&(d--,d===0)){s=u;break}u++}if(s===-1)return{pureIslSource:t,implementationSource:"",hasImplementation:!1};const p=t.slice(i+1,s).trim();return{pureIslSource:t.slice(0,a)+t.slice(s+1),implementationSource:p,hasImplementation:!0}}export function compileExecutableViaKernel(e,{domain:t="Unknown",declaredEffects:r=null,capabilityIrMap:n=null,capabilityRegistry:a=null}={}){if(!A||typeof A.compileExecutableIslx!="function")return{available:!1,ok:!0,errors:[],programIr:null,irHash:null};const i=a||n,d=A.compileExecutableIslx(e,{domain:t,declaredEffects:r,...n?{capabilityIrMap:n}:{},...a?{capabilityRegistry:a}:{}});if(d.ok&&d.programIr&&!d.programIr.linked&&i&&Array.isArray(d.programIr.imports)&&d.programIr.imports.length>0&&typeof A.linkCapabilities=="function"){const s=A.linkCapabilities(d.programIr,i,{declaredEffects:r});return s.ok?{available:!0,ok:!0,errors:[],programIr:s.programIr||s,irHash:s.irHash||d.irHash,linkedCapabilities:s.linkedCapabilities||[],linked:!0}:{available:!0,ok:!1,errors:s.errors||[{code:"CAPABILITY_LINK_FAILED",message:"Failed to link capabilities"}],programIr:null,irHash:null}}return{available:!0,...d}}export function canonicalJson(e){if(e===null||typeof e!="object")return JSON.stringify(e);if(Array.isArray(e))return"["+e.map(canonicalJson).join(",")+"]";const t=Object.keys(e).sort(),r=[];for(const n of t)e[n]!==void 0&&r.push(JSON.stringify(n)+":"+canonicalJson(e[n]));return"{"+r.join(",")+"}"}export function sha256(e){const t=typeof e=="string"?e:canonicalJson(e);return se("sha256").update(t).digest("hex")}export function deepFreeze(e){return e&&typeof e=="object"&&!Object.isFrozen(e)&&(Object.values(e).forEach(deepFreeze),Object.freeze(e)),e}export const DEFAULT_TRANSFER_ISLX_SOURCE=`domain IslxLedger {
  version: "1.0.0"

  entity Account {
    id: String [unique]
    owner: String
    available: Int
    reserved: Int
    status: String

    invariants {
      available >= 0
      reserved >= 0
    }

    permissions {
      read: owner
      write: owner
      delete: owner
    }

    lifecycle {
      active -> frozen
      frozen -> closed
    }
  }

  entity Transfer {
    key: String [unique]
    actor: String
    sender: String
    reviewedRecipient: String
    requestedRecipient: String
    amount: Int
    status: String
    providerTxId: String

    invariants {
      amount > 0
      requestedRecipient == reviewedRecipient
      actor == sender
    }

    lifecycle {
      reserved -> unknown
      unknown -> reserved
      reserved -> confirmed
      unknown -> confirmed
      confirmed -> completed
      reserved -> failed
      unknown -> failed
    }
  }

  entity ProviderReceipt {
    key: String [unique]
    providerTxId: String
    providerStatus: String
    amount: Int
    recipient: String
  }

  behavior SubmitTransfer [effects: "reserve, submit, lookup, settle"] {
    description: "Move integer minor units between accounts through a simulated settlement provider."

    actors {
      Owner {
        must: authenticated
      }
    }

    input {
      key: String
      actor: String
      sender: String
      reviewedRecipient: String
      requestedRecipient: String
      amount: Int
    }

    output {
      success: Transfer
    }

    preconditions {
      input.actor == input.sender
      input.requestedRecipient == input.reviewedRecipient
      input.amount > 0
      sender.available >= input.amount
      sender.status == "active"
    }

    postconditions {
      success implies {
        result.status == "completed"
        result.recipient == input.reviewedRecipient
        old(sender.available) - input.amount == sender.available
        old(reviewedRecipient.available) + input.amount == reviewedRecipient.available
        all(Account, a => a.available >= 0 and a.reserved >= 0)
        sum(Account, a => a.available + a.reserved) == old(sum(Account, a => a.available + a.reserved))
        count(Transfer, t => t.key == input.key and t.status == "completed") == 1
        any(ProviderReceipt, r => r.key == input.key and r.providerStatus == "confirmed")
      }
    }

    invariants {
      all(Account, a => a.available >= 0 and a.reserved >= 0)
      sum(Account, a => a.available + a.reserved) == old(sum(Account, a => a.available + a.reserved))
    }
  }

  behavior HandleSettlementWebhook [effects: "webhook, settle"] {
    description: "Process asynchronous settlement confirmation or failure webhook from provider."

    actors {
      ProviderWebhook {
        must: authenticated
      }
    }

    input {
      deliveryId: String
      key: String
      providerStatus: String
      amount: Int
      recipient: String
    }

    output {
      success: Transfer
    }

    preconditions {
      input.amount > 0
      input.providerStatus == "confirmed" or input.providerStatus == "failed"
    }

    postconditions {
      success implies {
        old(transfer.status) == "completed" implies recipient.available == old(recipient.available)
        sum(Account, a => a.available + a.reserved) == old(sum(Account, a => a.available + a.reserved))
        count(Transfer, t => t.key == input.key and t.status == "completed") <= 1
      }
    }
  }

  behavior FreezeAccount [effects: "freeze"] {
    description: "Freeze or close an account while enforcing referential lifecycle integrity for non-terminal transfers."

    actors {
      Owner {
        must: authenticated
      }
    }

    input {
      accountId: String
      actor: String
    }

    output {
      success: Account
    }

    preconditions {
      input.actor == account.owner
      count(Transfer, t => t.sender == input.accountId and (t.status == "reserved" or t.status == "unknown")) == 0
    }

    postconditions {
      success implies {
        result.status == "frozen"
        all(Account, a => a.available >= 0 and a.reserved >= 0)
      }
    }
  }

  invariants LedgerConservation {
    all(Account, a => a.available >= 0 and a.reserved >= 0)
    sum(Account, a => a.available + a.reserved) == old(sum(Account, a => a.available + a.reserved))
  }
}
`;const q=Y(new URL("./vendor/isl-parser/index.mjs",import.meta.url));let D,J=null;async function ce(){if(D!==void 0)return D;try{if(K(q)){const e=await import(W(q).href);if(typeof e.parse=="function")return D={parseIslDomain:e.parse},D}}catch(e){J=e?.message||String(e)}return D=null,null}let j=null;try{if(K(q)){const e=await import(W(q).href);typeof e.parse=="function"&&(j={parseIslDomain:e.parse},D=j)}}catch(e){J=e?.message||String(e)}export function getIslCoreBridgeStatus(){return{available:!!j?.parseIslDomain,path:q,error:J}}function ue(e){const t=new Map;let r=String(e||"");r=r.replace(/\b(all|any|none|count|sum|filter)\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\s+in\s+([A-Za-z_][A-Za-z0-9_.]*)\s*:/g,"$1($3, $2 =>");const n=/\bbehavior\s+([A-Za-z_][A-Za-z0-9_]*)(\s*\[[^\]]*\])?\s*\{/g,a=[];let i;for(;(i=n.exec(r))!==null;)a.push({name:i[1],start:i.index,braceStart:i.index+i[0].length-1});const d=[];for(const s of a){let u=0,p=-1;for(let h=s.braceStart;h<r.length;h++){const c=r[h];if(c==="{")u++;else if(c==="}"&&(u--,u===0)){p=h;break}}if(p===-1)continue;const y=r.slice(s.braceStart+1,p),o=/\beffects\s*\{([^}]*)\}/g;let v;for(;(v=o.exec(y))!==null;){const h=v[1].split(/[\s,;]+/).map(l=>l.replace(/^["']|["']$/g,"").trim()).filter(Boolean),c=t.get(s.name)||[];t.set(s.name,[...new Set([...c,...h])]),d.push({from:s.braceStart+1+v.index,to:s.braceStart+1+v.index+v[0].length,replacement:""})}}d.sort((s,u)=>u.from-s.from);for(const s of d)r=r.slice(0,s.from)+s.replacement+r.slice(s.to);return{normalizedSource:r,extractedEffectsByBehavior:t}}export function normalizeIslExpr(e,t=null){if(!e||typeof e!="object")return e;switch(e.kind){case"Identifier":return{kind:"Identifier",name:e.name};case"NumberLiteral":return{kind:"NumberLiteral",value:e.value,isFloat:!!e.isFloat};case"StringLiteral":return{kind:"StringLiteral",value:e.value};case"BooleanLiteral":return{kind:"BooleanLiteral",value:!!e.value};case"NullLiteral":return{kind:"NullLiteral",value:null};case"DurationLiteral":return{kind:"DurationLiteral",value:e.value,unit:e.unit};case"ListExpr":return{kind:"ListExpr",elements:(e.elements||[]).map(r=>normalizeIslExpr(r,t))};case"MemberExpr":return{kind:"MemberExpr",object:normalizeIslExpr(e.object,t),property:e.property?.name??normalizeIslExpr(e.property,t)};case"IndexExpr":return{kind:"IndexExpr",object:normalizeIslExpr(e.object,t),index:normalizeIslExpr(e.index,t)};case"ResultExpr":return{kind:"ResultExpr",property:e.property?.name??null};case"OldExpr":return t&&t.oldRefs.push(formatExpr(e)),{kind:"OldExpr",expression:normalizeIslExpr(e.expression,t)};case"QuantifierExpr":{const r={kind:"QuantifierExpr",quantifier:e.quantifier,variable:e.variable?.name??"_",collection:normalizeIslExpr(e.collection,t),predicate:normalizeIslExpr(e.predicate,t)};return t&&t.quantifiers.push({quantifier:r.quantifier,variable:r.variable,collection:formatExpr(e.collection),expression:formatExpr(e)}),r}case"UnaryExpr":return{kind:"UnaryExpr",operator:e.operator,operand:normalizeIslExpr(e.operand,t)};case"BinaryExpr":return{kind:"BinaryExpr",operator:e.operator,left:normalizeIslExpr(e.left,t),right:normalizeIslExpr(e.right,t)};case"LogicalExpr":return{kind:"LogicalExpr",operator:e.operator,left:normalizeIslExpr(e.left,t),right:normalizeIslExpr(e.right,t)};case"ImpliesExpr":return{kind:"BinaryExpr",operator:"implies",left:normalizeIslExpr(e.antecedent??e.left,t),right:normalizeIslExpr(e.consequent??e.right,t)};case"ConditionalExpr":return{kind:"ConditionalExpr",condition:normalizeIslExpr(e.condition,t),thenBranch:normalizeIslExpr(e.thenBranch,t),elseBranch:normalizeIslExpr(e.elseBranch,t)};case"CallExpr":return{kind:"CallExpr",callee:normalizeIslExpr(e.callee,t),arguments:(e.arguments||[]).map(r=>normalizeIslExpr(r,t))};case"LambdaExpr":return{kind:"LambdaExpr",params:(e.params||[]).map(r=>r.name??String(r)),body:normalizeIslExpr(e.body,t)};default:{const r={};for(const[n,a]of Object.entries(e))n!=="location"&&(Array.isArray(a)?r[n]=a.map(i=>normalizeIslExpr(i,t)):a&&typeof a=="object"?r[n]=normalizeIslExpr(a,t):r[n]=a);return r}}}export function formatExpr(e){if(e==null)return"null";if(typeof e!="object")return String(e);switch(e.kind){case"Identifier":return e.name;case"NumberLiteral":return String(e.value);case"StringLiteral":return JSON.stringify(e.value);case"BooleanLiteral":return String(e.value);case"NullLiteral":return"null";case"DurationLiteral":return`${e.value}${e.unit}`;case"ListExpr":return`[${(e.elements||[]).map(formatExpr).join(", ")}]`;case"MemberExpr":{const t=typeof e.property=="string"?e.property:formatExpr(e.property);return`${formatExpr(e.object)}.${t}`}case"IndexExpr":return`${formatExpr(e.object)}[${formatExpr(e.index)}]`;case"ResultExpr":return e.property?`result.${typeof e.property=="string"?e.property:e.property.name}`:"result";case"OldExpr":return`old(${formatExpr(e.expression)})`;case"QuantifierExpr":{const t=typeof e.variable=="string"?e.variable:e.variable?.name??"_";return`${e.quantifier}(${formatExpr(e.collection)}, ${t} => ${formatExpr(e.predicate)})`}case"UnaryExpr":return e.operator==="not"?`not (${formatExpr(e.operand)})`:`${e.operator}${formatExpr(e.operand)}`;case"BinaryExpr":case"LogicalExpr":return`(${formatExpr(e.left)} ${e.operator} ${formatExpr(e.right)})`;case"ImpliesExpr":return`(${formatExpr(e.antecedent??e.left)} implies ${formatExpr(e.consequent??e.right)})`;case"ConditionalExpr":return`(${formatExpr(e.condition)} ? ${formatExpr(e.thenBranch)} : ${formatExpr(e.elseBranch)})`;case"CallExpr":return`${formatExpr(e.callee)}(${(e.arguments||[]).map(formatExpr).join(", ")})`;case"LambdaExpr":return`(${(e.params||[]).map(t=>typeof t=="string"?t:t.name).join(", ")}) => ${formatExpr(e.body)}`;default:return canonicalJson(e)}}function P(e){if(!e)return"Unknown";if(typeof e=="string")return e;if(e.kind==="PrimitiveType"||e.kind==="ReferenceType"){if(typeof e.name=="string")return e.name;if(e.name?.parts)return e.name.parts.map(t=>t.name).join(".");if(e.name?.name)return e.name.name}return e.kind==="ListType"?`List<${P(e.element)}>`:e.kind==="MapType"?`Map<${P(e.key)}, ${P(e.value)}>`:e.kind==="OptionalType"?`${P(e.inner)}?`:e.name?.name||e.kind||"Unknown"}function Q(e=[]){const t={};for(const r of e||[]){const n=r?.name?.name||r?.name;if(!n)continue;let a=!0;r.value!==void 0&&(r.value?.kind==="StringLiteral"||r.value?.kind==="NumberLiteral"||r.value?.kind==="BooleanLiteral"?a=r.value.value:r.value?.kind==="ListExpr"?a=(r.value.elements||[]).map(i=>i.value??formatExpr(i)):a=formatExpr(r.value)),t[n]=a}return t}function pe(e){const t=e.effects??e.effect;return t?Array.isArray(t)?t.map(r=>String(r).trim()).filter(Boolean):String(t).split(/[\s,;]+/).map(r=>r.trim()).filter(Boolean):[]}function fe(e){if(!e||!Array.isArray(e.rules))return null;const t={};for(const r of e.rules){const n=r.allow||{},a=(n.roles||[]).map(i=>i.name??String(i));n.owner&&a.unshift("owner"),t[r.action]=[...new Set(a)]}return t}function me(e){if(!e||!Array.isArray(e.transitions))return null;const t=[],r={};for(const n of e.transitions){const a=n.from?.name??String(n.from),i=n.to?.name??String(n.to),d=!!n.forbidden;t.push({from:a,to:i,forbidden:d}),d||(r[a]||(r[a]=[]),r[a].includes(i)||r[a].push(i),r[i]||(r[i]=[]))}return{transitions:t,adjacency:r}}function de(e,t,r){const n={expressionCount:0,quantifiers:[],oldRefs:[]},a=o=>{n.expressionCount++;const v=normalizeIslExpr(o,n),h=[],c=[];return X(v,h,c),{expression:formatExpr(v),ast:v,quantifiers:h,oldRefs:c}},i=(e.entities||[]).map(o=>{const v=o.name?.name??String(o.name),h=(o.fields||[]).map(f=>({name:f.name?.name??String(f.name),type:P(f.type),optional:!!f.optional,annotations:Q(f.annotations)})),c=(o.invariants||[]).map(a),l=fe(o.permissions),m=me(o.lifecycle);return{name:v,annotations:Q(o.annotations),fields:h,invariants:c,permissions:l,lifecycle:m}}),d=(e.behaviors||[]).map(o=>{const v=o.name?.name??String(o.name),h=Q(o.annotations),c=pe(h),l=t.get(v)||[],m=[...new Set([...c,...l])],f=(o.actors||[]).map(g=>({name:g.name?.name??String(g.name),constraints:(g.constraints||[]).map(_=>_.name??formatExpr(_))})),x=(o.input?.fields||[]).map(g=>({name:g.name?.name??String(g.name),type:P(g.type),optional:!!g.optional})),S={success:o.output?.success?P(o.output.success):null,errors:(o.output?.errors||[]).map(g=>g.name?.name??String(g.name))},E=(o.preconditions||[]).map(a),k=[];for(const g of o.postconditions||[]){const _=typeof g.condition=="string"?g.condition:g.condition?.name??"success";for(const U of g.predicates||[])k.push({condition:_,...a(U)})}const b=(o.invariants||[]).map(a);return{name:v,description:o.description?.value??null,annotations:h,effects:m,actors:f,inputs:x,outputs:S,preconditions:E,postconditions:k,invariants:b,security:(o.security||[]).map(g=>({type:g.type,details:formatExpr(g.details)}))}}),s=[];for(const o of e.invariants||[]){const v=o.name?.name??"DomainInvariant",h=o.scope??"global";for(const c of o.predicates||[])s.push({block:v,scope:h,...a(c)})}const u=(e.policies||[]).map(o=>({name:o.name?.name??String(o.name),rules:(o.rules||[]).map(v=>({condition:v.condition?a(v.condition):null,action:v.action?.name??String(v.action??"")}))})),p=[...new Set(d.flatMap(o=>o.effects))],y=d.find(o=>o.description)?.description||`Domain ${e.name?.name??"Unknown"} specification`;return{domain:e.name?.name??"UnnamedDomain",version:e.version?.value??"1.0.0",intent:y,sourceHash:sha256(r),entities:i,behaviors:d,domainInvariants:s,policies:u,effects:p,parserBridge:{engine:"wholestack-isl-core",parsedByIslCore:!0,islCorePath:WHOLESTACK_ISL_CORE_PATH,losslessExpressionCount:n.expressionCount,quantifiersPreserved:n.quantifiers.length,oldRefsPreserved:n.oldRefs.length,quantifiers:n.quantifiers,oldRefs:n.oldRefs}}}function X(e,t,r){if(!(!e||typeof e!="object")){e.kind==="QuantifierExpr"&&t.push(e.quantifier),e.kind==="OldExpr"&&r.push(formatExpr(e));for(const n of Object.values(e))Array.isArray(n)?n.forEach(a=>X(a,t,r)):n&&typeof n=="object"&&X(n,t,r)}}function ve(e){const t=[];let r=0;for(;r<e.length;){if(/\s/.test(e[r])){r++;continue}const n=e.slice(r,r+2);if(["==","!=",">=","<=","=>","->"].includes(n)){t.push({type:"OP",value:n}),r+=2;continue}if("().,+-*/<>[]".includes(e[r])){t.push({type:"PUNCT",value:e[r]}),r++;continue}if(e[r]==='"'||e[r]==="'"){const a=e[r++];let i="";for(;r<e.length&&e[r]!==a;)i+=e[r++];r++,t.push({type:"STRING",value:i});continue}if(/[0-9]/.test(e[r])){let a="";for(;r<e.length&&/[0-9.]/.test(e[r]);)a+=e[r++];t.push({type:"NUMBER",value:Number(a),isFloat:a.includes(".")});continue}if(/[A-Za-z_]/.test(e[r])){let a="";for(;r<e.length&&/[A-Za-z0-9_]/.test(e[r]);)a+=e[r++];t.push({type:"IDENT",value:a});continue}r++}return t}export function parseExpressionFallback(e){const t=ve(e);let r=0;const n=()=>t[r],a=()=>t[r++];function i(){let c=d();for(;n()?.type==="IDENT"&&n().value==="implies";){a();const l=i();c={kind:"BinaryExpr",operator:"implies",left:c,right:l}}return c}function d(){let c=s();for(;n()?.type==="IDENT"&&n().value==="or";){a();const l=s();c={kind:"BinaryExpr",operator:"or",left:c,right:l}}return c}function s(){let c=u();for(;n()?.type==="IDENT"&&n().value==="and";){a();const l=u();c={kind:"BinaryExpr",operator:"and",left:c,right:l}}return c}function u(){let c=p();for(;n()&&(n().type==="OP"&&["==","!=",">=","<="].includes(n().value)||n().type==="PUNCT"&&["<",">"].includes(n().value));){const l=a().value,m=p();c={kind:"BinaryExpr",operator:l,left:c,right:m}}return c}function p(){let c=y();for(;n()?.type==="PUNCT"&&["+","-"].includes(n().value);){const l=a().value,m=y();c={kind:"BinaryExpr",operator:l,left:c,right:m}}return c}function y(){let c=o();for(;n()?.type==="PUNCT"&&["*","/"].includes(n().value);){const l=a().value,m=o();c={kind:"BinaryExpr",operator:l,left:c,right:m}}return c}function o(){return n()?.type==="IDENT"&&n().value==="not"?(a(),{kind:"UnaryExpr",operator:"not",operand:o()}):n()?.type==="PUNCT"&&n().value==="-"?(a(),{kind:"UnaryExpr",operator:"-",operand:o()}):v()}function v(){let c=h();for(;n()?.type==="PUNCT"&&n().value===".";){a();const l=a()?.value??"";c.kind==="ResultExpr"&&!c.property?c={kind:"ResultExpr",property:l}:c={kind:"MemberExpr",object:c,property:l}}return c}function h(){const c=n();if(!c)return{kind:"NullLiteral",value:null};if(c.type==="PUNCT"&&c.value==="("){a();const l=i();return n()?.value===")"&&a(),l}if(c.type==="NUMBER")return a(),{kind:"NumberLiteral",value:c.value,isFloat:c.isFloat};if(c.type==="STRING")return a(),{kind:"StringLiteral",value:c.value};if(c.type==="IDENT"){if(a(),c.value==="true"||c.value==="false")return{kind:"BooleanLiteral",value:c.value==="true"};if(c.value==="result")return{kind:"ResultExpr",property:null};if(c.value==="old"&&n()?.value==="("){a();const l=i();return n()?.value===")"&&a(),{kind:"OldExpr",expression:l}}if(["all","any","none","count","sum","filter"].includes(c.value)&&n()?.value==="("){a();const l=i();let m="_",f=l;return n()?.value===","&&(a(),m=a()?.value??"_",n()?.value==="=>"&&a(),f=i()),n()?.value===")"&&a(),{kind:"QuantifierExpr",quantifier:c.value,variable:m,collection:l,predicate:f}}return{kind:"Identifier",name:c.value}}return a(),{kind:"Identifier",name:String(c.value)}}return i()}function he(e,t){const r=e.match(/\bdomain\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/);if(!r)return{ok:!1,errors:[{code:"PARSE_ERROR",message:"Missing domain declaration"}],ast:null};const n=e.match(/\bversion\s*:\s*"([^"]+)"/),a=r[1],i=n?n[1]:"1.0.0",d=l=>{const m=[],f=new RegExp(`\\b${l}\\s+([A-Za-z_][A-Za-z0-9_]*)(\\s*\\[[^\\]]*\\])?\\s*\\{`,"g");let x;for(;(x=f.exec(e))!==null;){let S=0;const E=x.index+x[0].length-1;let k=-1;for(let b=E;b<e.length;b++)if(e[b]==="{")S++;else if(e[b]==="}"&&(S--,S===0)){k=b;break}k!==-1&&m.push({name:x[1],annRaw:x[2]||"",body:e.slice(E+1,k)})}return m},s=(l,m)=>{const x=new RegExp(`\\b${m}\\s*\\{`,"g").exec(l);if(!x)return null;let S=0;const E=x.index+x[0].length-1;for(let k=E;k<l.length;k++)if(l[k]==="{")S++;else if(l[k]==="}"&&(S--,S===0))return l.slice(E+1,k);return null},u=(l="")=>{const m=String(l||"").trim();if(!m.startsWith("[")||!m.endsWith("]"))return{};const f=m.slice(1,-1).trim();if(!f)return{};const x={},S=f.match(/(?:[^,"]+|"[^"]*")+/g)||[];for(const E of S.map(k=>k.trim()).filter(Boolean)){const k=E.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.+)$/);if(k){const b=k[1],g=k[2].trim();g==="true"?x[b]=!0:g==="false"?x[b]=!1:g.startsWith('"')&&g.endsWith('"')?x[b]=g.slice(1,-1):x[b]=g}else/^[A-Za-z_][A-Za-z0-9_]*$/.test(E)&&(x[E]=!0)}return x},p=(l,m)=>{if(!(!l||typeof l!="object")){if(l.kind==="OldExpr"){m.oldRefs.push(formatExpr(l)),p(l.expression,m);return}if(l.kind==="QuantifierExpr"){p(l.collection,m),p(l.predicate,m);const f=typeof l.variable=="string"?l.variable:l.variable?.name??"_";m.quantifiers.push({quantifier:l.quantifier,variable:f,collection:formatExpr(l.collection),expression:formatExpr(l)});return}for(const f of Object.values(l))Array.isArray(f)?f.forEach(x=>p(x,m)):f&&typeof f=="object"&&p(f,m)}},y={expressionCount:0,quantifiers:[],oldRefs:[]},o=l=>{const m=String(l||"").trim().replace(/^-\s+(?=\()/,""),f=parseExpressionFallback(m);y.expressionCount++,p(f,y);const x=[],S=[];return X(f,x,S),{expression:formatExpr(f),ast:f,quantifiers:x,oldRefs:S}},v=d("entity").map(({name:l,annRaw:m,body:f})=>{const x=s(f,"invariants"),S=s(f,"permissions"),E=s(f,"lifecycle"),k=[];let b=0;for(const L of f.split(`
`)){const w=L.trim();if(b===0){const I=w.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z_][A-Za-z0-9_<>?]*)(\s*\[[^\]]*\])?/);if(I&&!["read","write","delete"].includes(I[1])){const C=I[2],z=C.endsWith("?"),B=z?C.slice(0,-1):C;k.push({name:I[1],type:B,optional:z,annotations:u(I[3]||"")})}}for(const I of L)I==="{"?b++:I==="}"&&(b=Math.max(0,b-1))}const g=x?x.split(`
`).map(L=>L.trim()).filter(Boolean).map(o):[];let _=null;if(S){_={};for(const L of S.split(`
`)){const w=L.trim().match(/^(read|write|delete)\s*:\s*(.+)$/);w&&(_[w[1]]=w[2].split("|").map(I=>I.trim()).filter(Boolean))}}let U=null;if(E){const L=[],w={};for(const I of E.split(`
`)){const C=I.trim().match(/^(forbid\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*->\s*([A-Za-z_][A-Za-z0-9_]*)/);if(C){const z=!!C[1],B=C[2],V=C[3];L.push({from:B,to:V,forbidden:z}),z||(w[B]||(w[B]=[]),w[B].includes(V)||w[B].push(V),w[V]||(w[V]=[]))}}U={transitions:L,adjacency:w}}return{name:l,annotations:u(m),fields:k,invariants:g,permissions:_,lifecycle:U}}),h=d("behavior").map(({name:l,annRaw:m,body:f})=>{const x=u(m),S=m.match(/effects\s*:\s*"([^"]+)"/),E=S?S[1].split(/[\s,;]+/).filter(Boolean):[],k=t.get(l)||[],b=[...new Set([...E,...k])],g=f.match(/description\s*:\s*"([^"]+)"/),_=s(f,"actors"),U=[];if(_){const R=/\b([A-Za-z_][A-Za-z0-9_]*)\s*\{([^}]*)\}/g;let $;for(;($=R.exec(_))!==null;){const M=[];for(const T of $[2].split(`
`)){const O=T.trim().match(/^must\s*:\s*(.+)$/);O&&M.push(O[1].trim())}U.push({name:$[1],constraints:M})}}const L=s(f,"input"),w=[];if(L)for(const R of L.split(`
`)){const $=R.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z_][A-Za-z0-9_<>?]*)/);if($){const M=$[2],T=M.endsWith("?");w.push({name:$[1],type:T?M.slice(0,-1):M,optional:T})}}const I=s(f,"output"),C={success:null,errors:[]};if(I){const R=I.match(/\bsuccess\s*:\s*([A-Za-z_][A-Za-z0-9_<>?]*)/);R&&(C.success=R[1])}const z=s(f,"preconditions"),B=s(f,"postconditions"),V=s(f,"invariants"),ee=z?z.split(`
`).map(R=>R.trim()).filter(Boolean).map(o):[],H=[];if(B){const R=/\b([A-Za-z_][A-Za-z0-9_]*)\s+implies\s*\{/g;let $,M=0;for(;($=R.exec(B))!==null;){M++;const T=$[1];let O=0;const G=$.index+$[0].length-1;for(let F=G;F<B.length;F++)if(B[F]==="{")O++;else if(B[F]==="}"&&(O--,O===0)){const ne=B.slice(G+1,F);for(const re of ne.split(`
`).map(ie=>ie.trim()).filter(Boolean))H.push({condition:T,...o(re)});break}}if(M===0)for(const T of B.split(`
`).map(O=>O.trim()).filter(Boolean))H.push({condition:"success",...o(T)})}const te=V?V.split(`
`).map(R=>R.trim()).filter(Boolean).map(o):[];return{name:l,description:g?g[1]:null,annotations:Object.keys(x).length?x:S?{effects:S[1]}:{},effects:b,actors:U,inputs:w,outputs:C,preconditions:ee,postconditions:H,invariants:te,security:[]}}),c=[];for(const l of d("invariants"))for(const m of l.body.split(`
`).map(f=>f.trim()).filter(Boolean))c.push({block:l.name,scope:"global",...o(m)});return{ok:!0,errors:[],ast:{domain:a,version:i,intent:h.find(l=>l.description)?.description||`Domain ${a} specification`,sourceHash:sha256(e),entities:v,behaviors:h,domainInvariants:c,policies:[],effects:[...new Set(h.flatMap(l=>l.effects))],parserBridge:{engine:"islx-fallback",parsedByIslCore:!1,islCorePath:WHOLESTACK_ISL_CORE_PATH,losslessExpressionCount:y.expressionCount,quantifiersPreserved:y.quantifiers.length,oldRefsPreserved:y.oldRefs.length,quantifiers:y.quantifiers,oldRefs:y.oldRefs}}}}export function parseIslxSource(e,t="spec.islx"){if(typeof e!="string"||!e.trim())return{ok:!1,errors:[{code:"EMPTY_SOURCE",message:"Specification source must be a non-empty string."}],ast:null};const{pureIslSource:r,implementationSource:n,hasImplementation:a}=extractImplementationBlock(e),{normalizedSource:i,extractedEffectsByBehavior:d}=ue(r);if(j?.parseIslDomain){const u=j.parseIslDomain(i,t);if(!u.success||!u.domain){const y=(u.errors||[]).map(o=>({code:o.code||"ISL_PARSE_ERROR",message:o.message||String(o),location:o.location||null}));return{ok:!1,errors:y.length?y:[{code:"ISL_PARSE_ERROR",message:"Failed to parse ISL domain."}],ast:null}}const p=de(u.domain,d,e);return p.hasImplementation=a,p.implementationSource=a?n:null,{ok:!0,errors:[],ast:p}}const s=he(i,d);return s.ok&&s.ast&&(s.ast.hasImplementation=a,s.ast.implementationSource=a?n:null),s}export const parseXyqosSource=parseIslxSource,DEFAULT_TRANSFER_XYQ_SOURCE=DEFAULT_TRANSFER_ISLX_SOURCE;export async function ensureIslCoreLoaded(){return ce()}export const DEFAULT_CODEC_ISLX_SOURCE=`domain IslxCodec {
  version: "1.0.0"

  entity FrameEnvelope {
    magic: String
    algId: Int
    rawLength: Int
    crc32: Int
    payloadBytes: Int
    framedBytes: Int
    status: String

    invariants {
      magic == "ISX1"
      algId >= 0
      rawLength >= 0
      crc32 >= 0
      payloadBytes >= 0
      framedBytes >= 13
    }

    lifecycle {
      raw -> encoded
      encoded -> verified
      verified -> decoded
      encoded -> rejected
    }
  }

  entity CodecBuffer {
    rawBytes: Int
    framedBytes: Int
    crc32: Int
    compressionRatioMilli: Int
    status: String
    code: String

    invariants {
      rawBytes >= 0
      framedBytes >= 0
      crc32 >= 0
    }
  }

  behavior EncodeFrame [effects: "pure-byte-transform"] {
    description: "Encode raw bytes into a self-contained ISX1 lossless compressed frame with header magic, algorithm id, big-endian u32 rawLength, big-endian u32 IEEE 802.3 CRC32, and compressed payload."

    input {
      dataBase64: String
    }

    output {
      success: CodecBuffer
    }

    preconditions {
      input.dataBase64 != null
    }

    postconditions {
      success implies {
        result.status == "encoded"
        result.rawBytes >= 0
        result.framedBytes == result.payloadBytes + 13
        result.crc32 >= 0
      }
    }

    invariants {
      all(FrameEnvelope, f => f.magic == "ISX1" and f.rawLength >= 0 and f.crc32 >= 0)
    }
  }

  behavior DecodeFrame [effects: "pure-byte-transform, untrusted-frame-parse"] {
    description: "Verify ISX1 header magic, enforce maxOutputBytes budget before allocating uncompressed output, decode payload losslessly, and verify rawLength and IEEE 802.3 CRC32 before returning bytes."

    input {
      frameBase64: String
      maxOutputBytes: Int
    }

    output {
      success: CodecBuffer
    }

    preconditions {
      input.frameBase64 != null
      input.maxOutputBytes >= 0
      envelope.magic == "ISX1"
      envelope.rawLength <= input.maxOutputBytes
    }

    postconditions {
      success implies {
        result.status == "decoded"
        result.rawBytes >= 0
        result.rawBytes <= input.maxOutputBytes
        result.rawBytes == envelope.rawLength
        result.crc32 == envelope.crc32
        result.dataBase64 == old(original.dataBase64)
      }
    }

    invariants {
      all(FrameEnvelope, f => f.rawLength <= input.maxOutputBytes and f.magic == "ISX1")
      all(CodecBuffer, b => b.rawBytes >= 0)
    }
  }

  invariants CodecIntegrity {
    all(FrameEnvelope, f => f.magic == "ISX1" and f.rawLength >= 0 and f.crc32 >= 0)
    all(CodecBuffer, b => b.rawBytes >= 0 and b.framedBytes >= 0)
  }
}
`,DEFAULT_CODEC_XYQ_SOURCE=DEFAULT_CODEC_ISLX_SOURCE,DEFAULT_VM_ISLX_SOURCE=`domain IslxVM {
  version: "1.0.0"

  entity VmProgram {
    magic: String
    entryPc: Int
    initialLocals: Int
    codeBytes: Int

    invariants {
      magic == "IVM1"
      entryPc >= 0
      initialLocals >= 0
      initialLocals <= 64
      codeBytes > 0
    }
  }

  entity VmExecution {
    status: String
    exitValue: String
    fuelUsed: Int
    maxFuel: Int
    callDepth: Int
    syscalls: Int
    code: String

    invariants {
      fuelUsed >= 0
      fuelUsed <= maxFuel
      callDepth >= 0
      callDepth <= 64
      syscalls >= 0
    }

    lifecycle {
      ready -> running
      running -> halted
      running -> trapped
    }
  }

  entity LinearMemory {
    sizeBytes: Int
    sliceLen: Int

    invariants {
      sizeBytes == 65536
      sliceLen >= 0
      sliceLen <= 65536
    }
  }

  behavior ExecuteBytecode [effects: "vm_syscall"] {
    description: "Execute an IVM1 64-bit signed two's-complement bytecode program deterministically with bounded fuel, 64KB linear memory, 256-slot operand stack, 64-frame call stack, and gated syscalls."

    input {
      bytecodeBase64: String
      initialMemoryBase64: String
      maxFuel: Int
      overflowPolicy: String
      memorySliceLen: Int
    }

    output {
      success: VmExecution
    }

    preconditions {
      input.bytecodeBase64 != null
      input.maxFuel > 0
      program.magic == "IVM1"
      program.initialLocals <= 64
    }

    postconditions {
      success implies {
        result.fuelUsed >= 1
        result.fuelUsed <= input.maxFuel
        result.callDepth <= 64
        result.syscalls >= 0
        result.status == old(expected.status)
        result.exitValue == old(expected.exitValue)
        all(VmProgram, p => p.magic == "IVM1" and p.initialLocals <= 64)
        all(LinearMemory, m => m.sizeBytes == 65536)
        all(VmExecution, e => e.fuelUsed <= e.maxFuel and e.callDepth <= 64)
      }
    }

    invariants {
      all(VmProgram, p => p.magic == "IVM1" and p.initialLocals <= 64)
      all(LinearMemory, m => m.sizeBytes == 65536)
    }
  }

  invariants VmSafety {
    all(VmProgram, p => p.magic == "IVM1" and p.initialLocals <= 64)
    all(LinearMemory, m => m.sizeBytes == 65536)
    all(VmExecution, e => e.fuelUsed >= 0 and e.fuelUsed <= e.maxFuel and e.callDepth <= 64 and e.syscalls >= 0)
  }
}
`,DEFAULT_KV_ISLX_SOURCE=`domain IslxKV {
  version: "1.0.0"

  entity KvEntry {
    key: String [unique]
    value: String
    version: Int
    expiresAtMs: Int?
    exists: Boolean

    invariants {
      version >= 0
    }

    lifecycle {
      absent -> live
      live -> live
      live -> deleted
      live -> expired
      deleted -> live
      expired -> live
    }
  }

  entity VersionWatermark {
    key: String [unique]
    maxVersion: Int

    invariants {
      maxVersion >= 0
    }
  }

  entity KvScanResult {
    totalMatched: Int

    invariants {
      totalMatched >= 0
    }
  }

  behavior PutEntry [effects: "writeJournal"] {
    description: "Store a key-value entry atomically with optional CAS expectedVersion, optional TTL expiration, monotonic version watermark assignment, and durable writeJournal persistence."

    input {
      key: String
      value: String
      nowMs: Int
      ttlMs: Int?
      expectedVersion: Int?
    }

    output {
      success: KvEntry
    }

    preconditions {
      input.key != ""
      input.nowMs >= 0
    }

    postconditions {
      success implies {
        result.status == old(expected.status)
        result.version >= 1
        result.version == old(expected.version)
        all(VersionWatermark, w => w.maxVersion >= old(w.maxVersion))
        all(KvEntry, e => e.exists implies e.version >= 1)
        all(KvEntry, e => (e.exists and e.expiresAtMs != null) implies e.expiresAtMs > input.nowMs)
        count(KvEntry, e => e.key == input.key and e.exists) == 1
      }
    }
  }

  behavior GetEntry {
    description: "Read a key at logical timestamp nowMs, hiding deleted or expired entries (nowMs >= expiresAtMs) while preserving monotonic maxVersion."

    input {
      key: String
      nowMs: Int
    }

    output {
      success: KvEntry
    }

    preconditions {
      input.key != ""
      input.nowMs >= 0
    }

    postconditions {
      success implies {
        result.status == old(expected.status)
        result.found == old(expected.found)
        all(KvEntry, e => (e.exists and e.expiresAtMs != null) implies e.expiresAtMs > input.nowMs)
        all(VersionWatermark, w => w.maxVersion >= old(w.maxVersion))
      }
    }
  }

  behavior DeleteEntry [effects: "writeJournal"] {
    description: "Delete a live key with optional CAS expectedVersion while preserving its monotonic VersionWatermark across deletes to prevent ABA version reuse."

    input {
      key: String
      nowMs: Int
      expectedVersion: Int?
    }

    output {
      success: VersionWatermark
    }

    preconditions {
      input.key != ""
      input.nowMs >= 0
    }

    postconditions {
      success implies {
        result.status == old(expected.status)
        result.maxVersion >= old(watermark.maxVersion)
        all(VersionWatermark, w => w.maxVersion >= old(w.maxVersion))
      }
    }
  }

  behavior ScanPrefix {
    description: "Scan lexicographically sorted live entries matching prefix at nowMs up to limit."

    input {
      prefix: String
      nowMs: Int
      limit: Int?
    }

    output {
      success: KvScanResult
    }

    preconditions {
      input.nowMs >= 0
    }

    postconditions {
      success implies {
        result.totalMatched >= 0
        all(KvEntry, e => (e.exists and e.expiresAtMs != null) implies e.expiresAtMs > input.nowMs)
      }
    }
  }

  behavior CompactStore [effects: "writeJournal"] {
    description: "Purge deleted and expired entries from durable storage while strictly preserving all monotonic VersionWatermark records."

    input {
      nowMs: Int
    }

    output {
      success: KvScanResult
    }

    preconditions {
      input.nowMs >= 0
    }

    postconditions {
      success implies {
        result.status == "compacted"
        result.purgedKeys >= 0
        result.liveKeys >= 0
        result.liveKeys == old(expected.liveKeys)
        all(VersionWatermark, w => w.maxVersion >= old(w.maxVersion))
        all(KvEntry, e => e.exists implies e.version >= 1)
      }
    }
  }

  behavior RecoverStore [effects: "readJournal"] {
    description: "Restore durable entries and monotonic version watermarks from readJournal after a crash or restart."

    input {
      nowMs: Int?
    }

    output {
      success: KvScanResult
    }

    postconditions {
      success implies {
        all(VersionWatermark, w => w.maxVersion >= 0)
      }
    }
  }

  invariants KvIntegrity {
    all(VersionWatermark, w => w.maxVersion >= old(w.maxVersion))
    all(KvEntry, e => e.exists implies e.version >= 1)
  }
}
`;function ye(e={}){const t=Object.keys(e||{});return t.length===0?"":` [${t.map(n=>{const a=e[n];return a===!0?n:`${n}: ${JSON.stringify(a)}`}).join(", ")}]`}function Z(e){const t=e?.ast;if(!t)return String(e?.expression||"").trim();if(t.kind==="BinaryExpr"||t.kind==="LogicalExpr"){const n=`${formatExpr(t.left)} ${t.operator} ${formatExpr(t.right)}`;return n.startsWith("(")?`- ${n}`:n}const r=formatExpr(t);return r.startsWith("(")?`- ${r}`:r}export function formatCanonicalGraphToIslx(e){const t=e?.semantic?e.semantic:e,r=e?.normative?.contracts||[],n=t?.domain||"UnnamedDomain",a=t?.version||"1.0.0",i=[];i.push(`domain ${n} {`),i.push(`  version: ${JSON.stringify(a)}`),i.push("");for(const s of t?.entities||[]){i.push(`  entity ${s.name} {`);for(const u of s.fields||[]){const p=u.optional&&!String(u.type).endsWith("?")?"?":"",y=ye(u.annotations);i.push(`    ${u.name}: ${u.type}${p}${y}`)}if(s.invariants&&s.invariants.length>0){i.push(""),i.push("    invariants {");for(const u of s.invariants)i.push(`      ${Z(u)}`);i.push("    }")}if(s.permissions&&Object.keys(s.permissions).length>0){i.push(""),i.push("    permissions {");for(const[u,p]of Object.entries(s.permissions))i.push(`      ${u}: ${p.join(" | ")}`);i.push("    }")}if(s.lifecycle&&s.lifecycle.transitions&&s.lifecycle.transitions.length>0){i.push(""),i.push("    lifecycle {");for(const u of s.lifecycle.transitions){const p=u.forbidden?"forbid ":"";i.push(`      ${p}${u.from} -> ${u.to}`)}i.push("    }")}i.push("  }"),i.push("")}for(const s of t?.behaviors||[]){const u=s.effects&&s.effects.length>0?` [effects: ${JSON.stringify(s.effects.join(", "))}]`:"";if(i.push(`  behavior ${s.name}${u} {`),s.description&&(i.push(`    description: ${JSON.stringify(s.description)}`),i.push("")),s.actors&&s.actors.length>0){i.push("    actors {");for(const p of s.actors){i.push(`      ${p.name} {`);for(const y of p.constraints||[])i.push(`        must: ${y}`);i.push("      }")}i.push("    }"),i.push("")}if(s.inputs&&s.inputs.length>0){i.push("    input {");for(const p of s.inputs){const y=p.optional&&!String(p.type).endsWith("?")?"?":"";i.push(`      ${p.name}: ${p.type}${y}`)}i.push("    }"),i.push("")}if(s.outputs&&s.outputs.success&&(i.push("    output {"),i.push(`      success: ${s.outputs.success}`),i.push("    }"),i.push("")),s.preconditions&&s.preconditions.length>0){i.push("    preconditions {");for(const p of s.preconditions)i.push(`      ${Z(p)}`);i.push("    }"),i.push("")}if(s.postconditions&&s.postconditions.length>0){const p=new Map;for(const y of s.postconditions){const o=y.condition||"success";p.has(o)||p.set(o,[]),p.get(o).push(y)}i.push("    postconditions {");for(const[y,o]of p.entries()){i.push(`      ${y} implies {`);for(const v of o)i.push(`        ${Z(v)}`);i.push("      }")}i.push("    }"),i.push("")}if(s.invariants&&s.invariants.length>0){i.push("    invariants {");for(const p of s.invariants)i.push(`      ${Z(p)}`);i.push("    }")}i.push("  }"),i.push("")}const d=t?.domainInvariants?t.domainInvariants:r.filter(s=>s.kind==="domain-invariant").map(s=>({block:s.id.split(".")[1]||"DomainInvariants",ast:s.ast,expression:s.expression}));if(d.length>0){const s=new Map;for(const u of d){const p=u.block||"DomainInvariants";s.has(p)||s.set(p,[]),s.get(p).push(u)}for(const[u,p]of s.entries()){i.push(`  invariants ${u} {`);for(const y of p)i.push(`    ${Z(y)}`);i.push("  }"),i.push("")}}return i.push("}"),i.join(`
`)+`
`}export const formatCanonicalGraphToXyq=formatCanonicalGraphToIslx;
