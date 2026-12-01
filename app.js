(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const STORAGE_KEY = "tsukuru-log-v1";
  const colors = ["#ff8585","#ffbd69","#75c9a2","#78bde8","#a99bea","#e89ac6"];
  const today = new Date();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const parseDate = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
  const addDays = (date, days) => { const d=new Date(date); d.setDate(d.getDate()+days); return d; };
  const fmt = s => s ? `${parseDate(s).getMonth()+1}/${parseDate(s).getDate()}` : "期限未設定";
  const uid = () => Math.random().toString(36).slice(2,10);
  const initial = {theme:"colorful", tasks:[]};
  let state = load();
  let viewYear=today.getFullYear(), viewMonth=today.getMonth(), selectedDate=iso(new Date(viewYear,viewMonth,1));
  let expanded = new Set(), editingStep = null, editingTask = null;

  function load(){ try{return {...initial,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch{return {...initial}} }
  function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }
  function showToast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2200)}
  function monthTasks(y,m){return state.tasks.filter(t=>{const d=parseDate(t.deadline);return d.getFullYear()===y&&d.getMonth()===m})}
  function allSteps(t){return t.steps||[]}
  function progress(t){const s=allSteps(t);return s.length?Math.round(s.filter(x=>x.done).length/s.length*100):0}
  function applyTheme(){document.documentElement.dataset.theme=state.theme||"colorful";$$(".theme-choice").forEach(b=>b.classList.toggle("selected",b.dataset.theme===state.theme))}
  function render(){
    applyTheme(); $("#monthTitle").textContent=`${viewYear}年${viewMonth+1}月`;
    $("#yearTitle").textContent=`${viewYear}年`; renderCalendar(); renderTasks(); renderYear();
  }
  function renderCalendar(){
    const first=new Date(viewYear,viewMonth,1), start=first.getDay(), count=new Date(viewYear,viewMonth+1,0).getDate();
    const prevCount=new Date(viewYear,viewMonth,0).getDate(); const grid=$("#calendarGrid");grid.innerHTML="";
    for(let i=0;i<42;i++){
      let day, date, muted=false;
      if(i<start){day=prevCount-start+i+1;date=new Date(viewYear,viewMonth-1,day);muted=true}
      else if(i>=start+count){day=i-start-count+1;date=new Date(viewYear,viewMonth+1,day);muted=true}
      else{day=i-start+1;date=new Date(viewYear,viewMonth,day)}
      const key=iso(date), has=state.tasks.some(t=>t.deadline===key || t.steps.some(s=>s.deadline===key));
      const b=document.createElement("button");b.className="day"+(muted?" muted":"")+(key===iso(today)?" today":"")+(key===selectedDate?" selected":"")+(has?" has-task":"");b.textContent=day;
      b.addEventListener("click",()=>{if(muted){viewYear=date.getFullYear();viewMonth=date.getMonth()}selectedDate=key;render()});
      grid.append(b);
    }
  }
  function renderTasks(){
    const list=$("#taskList");list.innerHTML="";
    const tasks=state.tasks.filter(t=>{
      const d=parseDate(t.deadline);return d.getFullYear()===viewYear&&d.getMonth()===viewMonth;
    }).sort((a,b)=>a.deadline.localeCompare(b.deadline));
    const done=tasks.filter(t=>progress(t)===100).length;
    $("#monthStats").innerHTML=`<span class="stat-chip"><b>${tasks.length}</b>制作</span><span class="stat-chip"><b>${done}</b>完了</span><span class="stat-chip"><b>${tasks.reduce((n,t)=>n+t.steps.filter(s=>s.done).length,0)}</b>工程完了</span>`;
    $("#selectedDateTitle").textContent=`${viewMonth+1}月の制作`;
    $("#emptyMonth").classList.toggle("hidden",tasks.length>0);
    tasks.forEach((task,index)=>{
      const card=document.createElement("article");card.className="task-card";card.style.setProperty("--task-color",task.color||colors[index%colors.length]);
      const p=progress(task), isOpen=expanded.has(task.id);
      const top=document.createElement("div");top.className="task-top";
      top.innerHTML=`<span class="task-color"></span><div class="task-main"><div class="task-title"></div><div class="task-meta">完成期限 ${fmt(task.deadline)} ・ ${task.steps.length}工程 ・ ${p}%</div><div class="progress-line"><span style="width:${p}%"></span></div></div><button class="expand-button" aria-label="工程を展開">${isOpen?"−":"＋"}</button>`;
      top.querySelector(".task-title").textContent=task.name;top.querySelector("button").addEventListener("click",()=>{isOpen?expanded.delete(task.id):expanded.add(task.id);renderTasks()});
      card.append(top);
      if(isOpen){
        const detail=document.createElement("div");detail.className="task-details";
        if(task.notes){const desc=document.createElement("p");desc.className="task-description";desc.textContent=task.notes;detail.append(desc)}
        task.steps.forEach(step=>{
          const row=document.createElement("div");row.className="step-row";
          const check=document.createElement("input");check.type="checkbox";check.className="step-check";check.checked=!!step.done;check.setAttribute("aria-label",step.name+"を完了");
          check.addEventListener("change",()=>{step.done=check.checked;save();renderTasks();renderYear()});
          const label=document.createElement("span");label.className="step-label"+(step.done?" done":"");label.textContent=step.name;
          const date=document.createElement("span");date.className="step-date";date.textContent=fmt(step.deadline);
          const edit=document.createElement("button");edit.className="step-edit";edit.textContent="···";edit.setAttribute("aria-label","工程を編集");edit.addEventListener("click",()=>openStepEditor(task.id,step.id));
          row.append(check,label,date,edit);detail.append(row);
        });
        const actions=document.createElement("div");actions.className="task-actions";
        const add=document.createElement("button");add.className="text-button accent";add.textContent="＋ 工程を追加";add.addEventListener("click",()=>addStep(task.id));
        const rename=document.createElement("button");rename.className="text-button";rename.textContent="制作内容を編集";rename.addEventListener("click",()=>editTask(task.id));
        const remove=document.createElement("button");remove.className="text-button";remove.textContent="削除";remove.addEventListener("click",()=>deleteTask(task.id));
        actions.append(add,rename,remove);detail.append(actions);card.append(detail);
      }
      list.append(card);
    });
  }
  function renderYear(){
    const tasks=state.tasks.filter(t=>parseDate(t.deadline).getFullYear()===viewYear);
    const total=tasks.length, completed=tasks.filter(t=>progress(t)===100).length;
    $("#yearSummary").innerHTML=`<div class="summary-numbers"><div><strong>${total}</strong><span>年間の制作数</span></div><div><strong>${completed}</strong><span>完了した制作</span></div><div><strong>${tasks.reduce((n,t)=>n+t.steps.length,0)}</strong><span>全工程数</span></div></div>`;
    const grid=$("#yearGrid");grid.innerHTML="";
    for(let m=0;m<12;m++){
      const list=tasks.filter(t=>parseDate(t.deadline).getMonth()===m), done=list.filter(t=>progress(t)===100).length;
      const steps=list.reduce((n,t)=>n+t.steps.length,0), finished=list.reduce((n,t)=>n+t.steps.filter(s=>s.done).length,0);
      const pct=steps?Math.round(finished/steps*100):0;
      const tile=document.createElement("button");tile.className="month-tile";tile.style.setProperty("--tile-color",colors[m%colors.length]);
      tile.innerHTML=`<div class="month-tile-head"><span>${m+1}月</span><span class="month-count">${list.length}件</span></div><div class="mini-bar"><span style="width:${pct}%"></span></div><div class="month-tile-foot">${done}件完了 ・ 工程 ${finished}/${steps}</div>`;
      tile.addEventListener("click",()=>{viewMonth=m;selectedDate=iso(new Date(viewYear,m,1));switchView("month");render()});grid.append(tile);
    }
  }
  function switchView(name){$$(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$("#monthView").classList.toggle("hidden",name!=="month");$("#yearView").classList.toggle("hidden",name!=="year")}
  function makePlan(name,deadline,notes){
    const lower=(name+" "+notes).toLowerCase();
    let stages;
    if(/映像|動画|ストップモーション|アニメ|movie|video/.test(lower)) stages=["企画・構想","構成・絵コンテ","撮影・制作準備","素材・セット制作","撮影・素材収集","編集・音付け","最終確認・書き出し"];
    else if(/イラスト|絵|作画|漫画|デザイン|ビジュアル/.test(lower)) stages=["目的・参考資料の整理","ラフ・構図検討","方向性の確認","線画・清書","着彩・仕上げ","最終確認・書き出し"];
    else if(/展示|インスタレーション|イベント/.test(lower)) stages=["コンセプト・展示計画","作品・展示物の制作","会場・機材の確認","設営方法・動作テスト","搬入・設営","最終確認"];
    else if(/web|サイト|アプリ|プログラム|開発|ゲーム/.test(lower)) stages=["要件・目的の整理","構成・仕様設計","試作・プロトタイプ","本制作・実装","テスト・修正","最終確認・公開"];
    else stages=["目的・条件の整理","情報収集・参考資料集め","構成・計画づくり","試作・ラフ制作","本制作","調整・仕上げ","最終確認・提出"];
    const end=parseDate(deadline);
    const weights=stages.map((_,i)=>i===0?1.1:(i===stages.length-1?0.7:1));
    const total=weights.reduce((a,b)=>a+b,0);
    // Allocate the available span backwards, leaving a little breathing room at the end.
    const start=addDays(end,-Math.max(0,Math.round((end- new Date(today.getFullYear(),today.getMonth(),today.getDate()))/86400000)));
    const span=Math.max(stages.length-1,Math.round((end-start)/86400000));
    let elapsed=0;
    return stages.map((s,i)=>{
      elapsed+=weights[i]/total;
      const due=i===stages.length-1?end:addDays(start,Math.max(0,Math.round(span*elapsed)-1));
      return {id:uid(),name:s,deadline:iso(due),done:false};
    });
  }
  function openTaskDialog(){editingTask=null;$("#taskDialogTitle").textContent="制作を追加";$("#taskName").value="";$("#taskNotes").value="";$("#taskDeadline").value=iso(new Date(viewYear,viewMonth+1,0));$("#taskDialog").showModal()}
  $("#taskForm").addEventListener("submit",e=>{
    e.preventDefault();const name=$("#taskName").value.trim(),deadline=$("#taskDeadline").value,notes=$("#taskNotes").value.trim();
    if(!name||!deadline)return;
    const steps=makePlan(name,deadline,notes);
    const task={id:uid(),name,deadline,notes,steps,color:colors[state.tasks.length%colors.length]};
    state.tasks.push(task);save();expanded.add(task.id);viewYear=parseDate(deadline).getFullYear();viewMonth=parseDate(deadline).getMonth();selectedDate=deadline;
    $("#taskDialog").close();render();showToast("工程を作成して保存しました");
  });
  function addStep(taskId){const name=prompt("追加する工程名");if(!name?.trim())return;const due=prompt("期限（YYYY-MM-DD）※空欄でもOK",state.tasks.find(t=>t.id===taskId).deadline)||"";const t=state.tasks.find(t=>t.id===taskId);t.steps.push({id:uid(),name:name.trim(),deadline:/^\d{4}-\d{2}-\d{2}$/.test(due)?due:"",done:false});save();render();expanded.add(taskId);renderTasks()}
  function editTask(id){const t=state.tasks.find(x=>x.id===id);const name=prompt("制作内容",t.name);if(name===null)return;const deadline=prompt("完成期限（YYYY-MM-DD）",t.deadline);if(deadline===null)return;t.name=name.trim()||t.name;if(/^\d{4}-\d{2}-\d{2}$/.test(deadline))t.deadline=deadline;save();render();showToast("制作内容を更新しました")}
  function deleteTask(id){if(!confirm("この制作と工程を削除しますか？"))return;state.tasks=state.tasks.filter(t=>t.id!==id);expanded.delete(id);save();render();showToast("削除しました")}
  function openStepEditor(taskId,stepId){editingStep={taskId,stepId};const t=state.tasks.find(x=>x.id===taskId),s=t.steps.find(x=>x.id===stepId);$("#stepName").value=s.name;$("#stepDeadline").value=s.deadline||"";$("#editStepDialog").showModal()}
  $("#editStepForm").addEventListener("submit",e=>{e.preventDefault();if(!editingStep)return;const t=state.tasks.find(x=>x.id===editingStep.taskId),s=t.steps.find(x=>x.id===editingStep.stepId);s.name=$("#stepName").value.trim()||s.name;s.deadline=$("#stepDeadline").value;save();$("#editStepDialog").close();render();expanded.add(t.id);renderTasks();});
  $("#deleteStepBtn").addEventListener("click",()=>{if(!editingStep)return;const t=state.tasks.find(x=>x.id===editingStep.taskId);t.steps=t.steps.filter(s=>s.id!==editingStep.stepId);save();$("#editStepDialog").close();render();expanded.add(t.id);renderTasks()});
  $("#prevMonth").addEventListener("click",()=>{viewMonth--;if(viewMonth<0){viewMonth=11;viewYear--}selectedDate=iso(new Date(viewYear,viewMonth,1));render()});
  $("#nextMonth").addEventListener("click",()=>{viewMonth++;if(viewMonth>11){viewMonth=0;viewYear++}selectedDate=iso(new Date(viewYear,viewMonth,1));render()});
  $("#prevYear").addEventListener("click",()=>{viewYear--;render()});$("#nextYear").addEventListener("click",()=>{viewYear++;render()});
  $("#addTaskBtn").addEventListener("click",openTaskDialog);$("#settingsBtn").addEventListener("click",()=>$("#settingsDialog").showModal());
  $$(".tab").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
  $$("[data-close]").forEach(b=>b.addEventListener("click",()=>$("#"+b.dataset.close).close()));
  $$(".theme-choice").forEach(b=>b.addEventListener("click",()=>{state.theme=b.dataset.theme;save();applyTheme();showToast("テーマを変更しました")}));
  if("serviceWorker" in navigator && location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  render();
})();