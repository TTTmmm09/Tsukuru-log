(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const STORAGE_KEY = "tsukuru-log-v2";
  const colors = ["#ff8585","#ffbd69","#75c9a2","#78bde8","#a99bea","#e89ac6"];
  const today = new Date();
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const parseDate = s => { const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
  const addDays = (date, days) => { const d=new Date(date); d.setDate(d.getDate()+days); return d; };
  const fmt = s => s ? `${parseDate(s).getMonth()+1}/${parseDate(s).getDate()}` : "期限未設定";
  const uid = () => Math.random().toString(36).slice(2,10);
  const initial = {theme:"colorful", customAccent:"#78bde8", customSub:"#a99bea", showNotes:false, tasks:[], templateOverrides:{}, customTemplates:[], dailyReminderEnabled:false, dailyReminderTime:"09:00", lastNotifiedDate:""};
  let state = load();
  let viewYear=today.getFullYear(), viewMonth=today.getMonth(), selectedDate=iso(new Date(viewYear,viewMonth,1));
  let expanded = new Set(), editingStep = null, editingTask = null;

  function load(){ try{return {...initial,...JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")}}catch{return {...initial}} }
  function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }
  function showToast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove("show"),2200)}
  function allSteps(t){return t.steps||[]}
  function taskTouchesMonth(t,y,m){
    const matches=allSteps(t).some(step=>{const due=step.deadline||t.deadline;if(!due)return false;const d=parseDate(due);return d.getFullYear()===y&&d.getMonth()===m});
    if(matches)return true;
    if(t.deadline){const d=parseDate(t.deadline);return d.getFullYear()===y&&d.getMonth()===m}
    return false;
  }
  function tasksOnDate(key){return state.tasks.map(task=>({task,steps:allSteps(task).filter(step=>(step.deadline||task.deadline)===key),deadline:task.deadline===key})).filter(x=>x.deadline||x.steps.length)}
  function progress(t){const s=allSteps(t);return s.length?Math.round(s.filter(x=>x.done).length/s.length*100):0}
  function applyTheme(){
    document.documentElement.dataset.theme=state.theme||"colorful";
    document.documentElement.style.setProperty("--custom-accent",state.customAccent||"#78bde8");
    document.documentElement.style.setProperty("--custom-sub",state.customSub||"#a99bea");
    document.documentElement.classList.toggle("custom-theme",state.theme==="custom");
    $$(".theme-choice").forEach(b=>b.classList.toggle("selected",b.dataset.theme===state.theme));
    if($("#customAccent"))$("#customAccent").value=state.customAccent||"#78bde8";
    if($("#customSub"))$("#customSub").value=state.customSub||"#a99bea";
    if($("#dailyReminderEnabled"))$("#dailyReminderEnabled").checked=!!state.dailyReminderEnabled;
    if($("#dailyReminderTime"))$("#dailyReminderTime").value=state.dailyReminderTime||"09:00";
    if($("#showNotesSetting"))$("#showNotesSetting").checked=!!state.showNotes;
  }
  function render(){
    applyTheme(); $("#monthTitle").textContent=`${viewYear}年${viewMonth+1}月`;
    $("#yearTitle").textContent=`${viewYear}年`; renderCalendar(); renderSelectedDate(); renderTasks(); renderYear();
  }
  function renderCalendar(){
    const first=new Date(viewYear,viewMonth,1), start=first.getDay(), count=new Date(viewYear,viewMonth+1,0).getDate();
    const prevCount=new Date(viewYear,viewMonth,0).getDate(); const grid=$("#calendarGrid");grid.innerHTML="";
    for(let i=0;i<42;i++){
      let day, date, muted=false;
      if(i<start){day=prevCount-start+i+1;date=new Date(viewYear,viewMonth-1,day);muted=true}
      else if(i>=start+count){day=i-start-count+1;date=new Date(viewYear,viewMonth+1,day);muted=true}
      else{day=i-start+1;date=new Date(viewYear,viewMonth,day)}
      const key=iso(date), dayTasks=state.tasks.filter(t=>t.deadline===key || (t.steps||[]).some(s=>s.deadline===key));
      const b=document.createElement("button");b.className="day"+(muted?" muted":"")+(key===iso(today)?" today":"")+(key===selectedDate?" selected":"")+(dayTasks.length?" has-task":"");b.textContent=day;
      if(dayTasks.length){const mark=document.createElement("i");mark.className="day-mark";const cs=[...new Set(dayTasks.map((t,i)=>t.color||colors[i%colors.length]))].slice(0,4);mark.style.background=cs.length===1?cs[0]:`linear-gradient(90deg,${cs.map((c,i)=>`${c} ${i/cs.length*100}% ${(i+1)/cs.length*100}%`).join(",")})`;b.append(mark)}
      b.addEventListener("click",()=>{if(muted){viewYear=date.getFullYear();viewMonth=date.getMonth()}selectedDate=key;render()});
      grid.append(b);
    }
  }
  function renderSelectedDate(){
    const panel=$("#selectedDatePanel"), items=tasksOnDate(selectedDate);
    panel.innerHTML="";
    if(!items.length){panel.classList.add("hidden");return}
    panel.classList.remove("hidden");
    const head=document.createElement("div");head.className="selected-date-head";
    const title=document.createElement("strong");title.textContent=`${parseDate(selectedDate).getMonth()+1}月${parseDate(selectedDate).getDate()}日までの作業`;
    const count=document.createElement("span");count.className="selected-date-count";count.textContent=`${items.length}件`;
    head.append(title,count);panel.append(head);
    items.forEach(({task,steps,deadline},index)=>{
      const item=document.createElement("div");item.className="selected-date-item";
      const name=document.createElement("div");name.className="selected-date-task";
      const dot=document.createElement("i");dot.className="selected-date-dot";dot.style.background=task.color||colors[index%colors.length];
      const label=document.createElement("span");label.textContent=task.name;name.append(dot,label);item.append(name);
      if(deadline){const due=document.createElement("p");due.className="selected-date-step";due.textContent="制作全体の完成期限";item.append(due)}
      steps.forEach(step=>{const line=document.createElement("p");line.className="selected-date-step";line.textContent=`${step.done?"✓ ":"・"}${step.name}${step.estimateHours?`（${step.estimateHours}h）`:""}`;item.append(line)});
      if(state.showNotes&&task.notes){const note=document.createElement("p");note.className="selected-date-note";note.textContent=task.notes;item.append(note)}
      panel.append(item);
    });
  }
  function renderTasks(){
    const list=$("#taskList");list.innerHTML="";
    const tasks=state.tasks.filter(t=>taskTouchesMonth(t,viewYear,viewMonth)).sort((a,b)=>{
      const ad=allSteps(a).map(x=>x.deadline||a.deadline).filter(Boolean).sort()[0]||a.deadline;
      const bd=allSteps(b).map(x=>x.deadline||b.deadline).filter(Boolean).sort()[0]||b.deadline;
      return (ad||"").localeCompare(bd||"");
    });
    const done=tasks.filter(t=>progress(t)===100).length;
    $("#monthStats").innerHTML=`<span class="stat-chip"><b>${tasks.length}</b>制作</span><span class="stat-chip"><b>${done}</b>完了</span><span class="stat-chip"><b>${tasks.reduce((n,t)=>n+t.steps.filter(s=>s.done).length,0)}</b>工程完了</span>`;
    $("#selectedDateTitle").textContent=`${viewMonth+1}月の制作`;
    $("#emptyMonth").classList.toggle("hidden",tasks.length>0);
    tasks.forEach((task,index)=>{
      const card=document.createElement("article");card.className="task-card";card.style.setProperty("--task-color",task.color||colors[index%colors.length]);
      const p=progress(task), isOpen=expanded.has(task.id);
      const top=document.createElement("div");top.className="task-top";
      top.innerHTML=`<span class="task-color"></span><div class="task-main"><div class="task-title"></div><div class="task-meta">完成期限 ${fmt(task.deadline)} ・ ${task.steps.length}工程 ・ ${p}%</div><div class="progress-line"><span style="width:${p}%"></span></div></div><button class="expand-button" aria-label="工程を展開">${isOpen?"−":"＋"}</button>`;
      top.querySelector(".task-title").textContent=task.name;top.querySelector(".task-meta").textContent=`完成期限 ${fmt(task.deadline)} ・ ${task.genre?genreLabel(task.genre):"ジャンル未設定"} ・ ${task.steps.length}工程 ・ ${p}%`;top.querySelector("button").addEventListener("click",()=>{isOpen?expanded.delete(task.id):expanded.add(task.id);renderTasks()});
      card.append(top);
      if(isOpen){
        const detail=document.createElement("div");detail.className="task-details";
        if(state.showNotes&&task.notes){const desc=document.createElement("p");desc.className="task-description";desc.textContent=task.notes;detail.append(desc)}
        task.steps.forEach(step=>{
          const row=document.createElement("div");row.className="step-row";
          const check=document.createElement("input");check.type="checkbox";check.className="step-check";check.checked=!!step.done;check.setAttribute("aria-label",step.name+"を完了");
          check.addEventListener("change",()=>{step.done=check.checked;save();renderTasks();renderYear()});
          const label=document.createElement("span");label.className="step-label"+(step.done?" done":"");label.textContent=step.name;
          const date=document.createElement("span");date.className="step-date";date.textContent=fmt(step.deadline)+(step.estimateHours?` ・ ${step.estimateDays}日 / ${step.estimateHours}h`:"");date.classList.add("step-estimate");
          const edit=document.createElement("button");edit.className="step-edit";edit.textContent="···";edit.setAttribute("aria-label","工程を編集");edit.addEventListener("click",()=>openStepEditor(task.id,step.id));
          row.append(check,label,date,edit);detail.append(row);
        });
        const actions=document.createElement("div");actions.className="task-actions";
        const add=document.createElement("button");add.className="text-button accent";add.textContent="＋ 工程を追加";add.addEventListener("click",()=>addStep(task.id));
        const rename=document.createElement("button");rename.className="text-button";rename.textContent="制作内容を編集";rename.addEventListener("click",()=>editTask(task.id));
        const remove=document.createElement("button");remove.className="text-button";remove.textContent="削除";remove.addEventListener("click",()=>deleteTask(task.id));
        const color=document.createElement("input");color.type="color";color.className="task-color-picker";color.value=task.color||colors[index%colors.length];color.title="タスクの色を変更";color.setAttribute("aria-label","タスクの色を変更");color.addEventListener("input",()=>{task.color=color.value;save();card.style.setProperty("--task-color",task.color);renderCalendar();renderYear()});
        actions.append(add,rename,color,remove);detail.append(actions);card.append(detail);
      }
      list.append(card);
    });
  }
  function renderYear(){
    const tasks=state.tasks.filter(t=>parseDate(t.deadline).getFullYear()===viewYear || (t.steps||[]).some(s=>s.deadline && parseDate(s.deadline).getFullYear()===viewYear));
    const total=tasks.length, completed=tasks.filter(t=>progress(t)===100).length;
    $("#yearSummary").innerHTML=`<div class="summary-numbers"><div><strong>${total}</strong><span>年間の制作数</span></div><div><strong>${completed}</strong><span>完了した制作</span></div><div><strong>${tasks.reduce((n,t)=>n+(t.steps||[]).length,0)}</strong><span>全工程数</span></div></div>`;
    const monthly=Array.from({length:12},(_,m)=>{
      const byTask=new Map();
      tasks.forEach((task,index)=>{
        const steps=task.steps||[];let hours=0,hasMonth=false;
        steps.forEach(step=>{
          const due=step.deadline||task.deadline;
          if(!due)return;const d=parseDate(due);
          if(d.getFullYear()!==viewYear||d.getMonth()!==m)return;
          hasMonth=true;
          const h=Number(step.estimateHours)||((Number(step.estimateDays)||0)*5)||1;
          hours+=h;
        });
        if(!steps.length && task.deadline){const d=parseDate(task.deadline);if(d.getFullYear()===viewYear&&d.getMonth()===m){hasMonth=true;hours=1}}
        if(hasMonth)byTask.set(task.id,{task,hours,color:task.color||colors[index%colors.length]});
      });
      const entries=[...byTask.values()];return {month:m,entries,total:entries.reduce((n,x)=>n+x.hours,0)};
    });
    const maxHours=Math.max(0,...monthly.map(x=>x.total));
    const grid=$("#yearGrid");grid.innerHTML="";
    monthly.forEach(month=>{
      const tile=document.createElement("button");tile.className="month-tile";
      const head=document.createElement("div");head.className="month-tile-head";
      const monthName=document.createElement("span");monthName.textContent=(month.month+1)+"月";
      const totalLabel=document.createElement("span");totalLabel.className="month-total";totalLabel.textContent=(Math.round(month.total*10)/10).toLocaleString("ja-JP")+"h";
      head.append(monthName,totalLabel);
      const bar=document.createElement("div");bar.className="month-workload";bar.setAttribute("aria-label",`${month.month+1}月 ${month.total}時間`);
      month.entries.forEach(entry=>{const segment=document.createElement("span");segment.className="month-workload-segment";segment.style.width=(maxHours?entry.hours/maxHours*100:0)+"%";segment.style.background=entry.color;segment.title=`${entry.task.name}: ${Math.round(entry.hours*10)/10}h`;bar.append(segment)});
      const list=document.createElement("div");list.className="month-task-list";
      if(!month.entries.length){const empty=document.createElement("div");empty.className="month-empty";empty.textContent="制作予定なし";list.append(empty)}
      month.entries.forEach(entry=>{
        const row=document.createElement("div");row.className="month-task";
        const name=document.createElement("span");name.className="month-task-name";
        const dot=document.createElement("i");dot.className="month-task-dot";dot.style.background=entry.color;
        const label=document.createElement("span");label.textContent=entry.task.name;label.title=entry.task.name;name.append(dot,label);
        const track=document.createElement("div");track.className="month-task-track";
        const fill=document.createElement("span");fill.style.width=progress(entry.task)+"%";fill.style.background=entry.color;track.append(fill);
        const pct=document.createElement("span");pct.className="month-task-pct";pct.textContent=progress(entry.task)+"%";
        row.append(name,track,pct);list.append(row);
      });
      tile.append(head,bar,list);
      tile.addEventListener("click",()=>{viewMonth=month.month;selectedDate=iso(new Date(viewYear,month.month,1));switchView("month");render()});
      grid.append(tile);
    });
  }
  function switchView(name){$$(".tab").forEach(b=>b.classList.toggle("active",b.dataset.view===name));$("#monthView").classList.toggle("hidden",name!=="month");$("#yearView").classList.toggle("hidden",name!=="year")}
  const baseTemplates = {
    illustration:[['参考資料・方向性の整理',2],['アイデア・構図ラフ',4],['ラフ調整・方向性決定',2],['線画・清書',6],['着彩・仕上げ',8],['最終確認・書き出し',2]],
    mv:[['コンセプト・演出構想',5],['構成・絵コンテ',8],['素材・イラスト制作',20],['モーション・アニメーション',25],['映像編集・合成',20],['音合わせ・調整',5],['最終確認・書き出し',7]],
    live2d:[['仕様・動きの設計',3],['イラスト制作・パーツ分け',12],['リギング',15],['モーション制作',10],['動作確認・修正',3],['書き出し・最終確認',2]],
    animation2d:[['コンセプト・演出構想',8],['絵コンテ・タイミング設計',10],['キャラクター・背景デザイン',12],['レイアウト・原画',25],['中割り・清書',30],['着彩',15],['撮影・コンポジット',10],['音付け',5],['最終確認・書き出し',5]],
    installation:[['コンセプト・展示計画',6],['作品構想・仕様決定',6],['試作・プロトタイプ',8],['素材・作品制作',20],['プログラム・機材設定',8],['動作テスト・調整',8],['搬入・設営・最終確認',4]],
    game:[['企画・要件整理',10],['ゲーム仕様・設計',12],['キャラクター・背景・素材制作',18],['プログラミング・実装',60],['素材組み込み・演出',15],['テスト・デバッグ',15],['調整・最終確認',7],['ビルド・公開',3]],
    music:[['コンセプト・方向性決定',5],['作曲・メロディ制作',15],['編曲',12],['打ち込み・録音・音作り',10],['編集・素材整理',8],['ミックス',12],['マスタリング',4],['最終確認・書き出し',4]],
    other:[['目的・完成イメージの整理',3],['参考資料・リサーチ',4],['企画・制作方法の検討',5],['素材・道具・環境の準備',4],['制作',20],['確認・修正',8],['仕上げ・完成',4]]
  };
  const genreNames={illustration:"イラスト・一枚絵",mv:"MV・映像制作",animation:"Live2D・2Dアニメーション",installation:"展示・インスタレーション",webgame:"Web・アプリ・ゲーム",music:"楽曲制作",other:"その他"};
  function genreLabel(value){return genreNames[value]||"ジャンル未設定"}
  function getTemplates(){const built=Object.fromEntries(Object.entries(baseTemplates).map(([key,items])=>[key,(state.templateOverrides?.[key]||items).map(x=>[String(x[0]),Math.max(0.5,Number(x[1])||0.5)])]));(state.customTemplates||[]).forEach(t=>built["custom_"+t.id]=(t.steps||[]).map(x=>[String(x[0]),Math.max(0.5,Number(x[1])||0.5)]));return built}
  function templatesForGenre(genre,text){if(genre==="animation")return /live2d|live.?2d|リギング|パーツ分け|モデリング/.test(text)?"live2d":"animation2d";if(genre==="webgame")return /ゲーム|game/.test(text)?"game":"other";if(genre&&genre.startsWith("customtpl_"))return "custom_"+genre.slice(9);return ({illustration:"illustration",mv:"mv",installation:"installation",music:"music",other:"other"})[genre]||"illustration";}
  function makePlan(name,deadline,notes,genre){
    const text=(name+" "+notes).toLowerCase(); const type=templatesForGenre(genre,text); const templates=getTemplates();
    let stages=(templates[type]||templates.other).map(x=>({name:x[0],hours:x[1]}));
    const quantity=text.match(/(\d+)\s*(枚|点|体|キャラ|ページ|分|秒)/);
    if(quantity){const n=Number(quantity[1]),unit=quantity[2];let factor=1;
      if(["枚","点","ページ"].includes(unit)) factor=Math.max(1,Math.sqrt(n));
      if(["体","キャラ"].includes(unit)) factor=Math.max(1,1+(n-1)*0.55);
      if(unit==="分") factor=Math.max(1,1+(n-1)*0.18);
      if(factor>1){const target=type==="illustration"?3:type==="live2d"?2:type==="mv"?2:type==="animation2d"?4:type==="graphic"?3:type==="game"?3:type==="music"?1:-1;if(target>=0)stages[target].hours=Math.round(stages[target].hours*factor);}
    }
    if(/コンセプト.{0,8}(決定|確定済)|構成.{0,8}(決定|確定済)|企画.{0,8}(済|完了)/.test(text)) stages=stages.filter(x=>!/(構想|構成|コンセプト|目的・)/.test(x.name));
    if(/素材.{0,8}(用意済|完成済)|イラスト.{0,8}(用意済|完成済)/.test(text)) stages=stages.filter(x=>!/(素材|イラスト制作)/.test(x.name));
    if(/音(は|素材).{0,8}(不要|なし)|無音/.test(text)) stages=stages.filter(x=>!/(音合わせ|音付け)/.test(x.name));
    const end=parseDate(deadline), today0=new Date(today.getFullYear(),today.getMonth(),today.getDate());
    const start=new Date(Math.min(today0.getTime(),end.getTime())); const span=Math.max(0,Math.round((end-start)/86400000));
    const total=stages.reduce((n,x)=>n+x.hours,0);let accumulated=0;
    return stages.map((stage,i)=>{accumulated+=stage.hours;const due=i===stages.length-1?end:addDays(start,Math.min(span,Math.max(0,Math.round(span*accumulated/total)-1)));
      return {id:uid(),name:stage.name,deadline:iso(due),done:false,estimateHours:stage.hours,estimateDays:Math.round(stage.hours/5*10)/10};});
  }
  function refreshCustomGenreOptions(){const select=$("#taskGenre");[...select.querySelectorAll("option[data-custom]")].forEach(o=>o.remove());(state.customTemplates||[]).forEach(t=>{const o=document.createElement("option");o.value="customtpl_"+t.id;o.textContent=t.name;o.dataset.custom="1";select.append(o)});}
  function openTaskDialog(){
    refreshCustomGenreOptions();editingTask=null;$("#taskDialogTitle").textContent="制作を追加";$("#taskSubmitButton").textContent="工程を作成";
    $("#taskName").value="";$("#taskNotes").value="";$("#taskGenre").value="";$("#taskDeadline").value=iso(new Date(viewYear,viewMonth+1,0));$("#taskDialog").showModal();
  }
  function openEditTaskDialog(id){
    const t=state.tasks.find(x=>x.id===id);if(!t)return;refreshCustomGenreOptions();editingTask=id;
    $("#taskDialogTitle").textContent="制作内容を編集";$("#taskSubmitButton").textContent="変更を保存";
    $("#taskName").value=t.name;$("#taskNotes").value=t.notes||"";$("#taskGenre").value=t.genre||"";$("#taskDeadline").value=t.deadline||"";$("#taskDialog").showModal();
  }
  $("#taskForm").addEventListener("submit",e=>{
    e.preventDefault();const name=$("#taskName").value.trim(),deadline=$("#taskDeadline").value,notes=$("#taskNotes").value.trim(),genre=$("#taskGenre").value;
    if(!name||!deadline||!genre){showToast("制作ジャンルを選択してください");return;}
    if(editingTask){const task=state.tasks.find(t=>t.id===editingTask);if(!task)return;
      task.name=name;task.deadline=deadline;task.notes=notes;task.genre=genre;expanded.add(task.id);
      viewYear=parseDate(deadline).getFullYear();viewMonth=parseDate(deadline).getMonth();selectedDate=deadline;
      save();$("#taskDialog").close();render();showToast("制作内容を更新しました");
    }else{const steps=makePlan(name,deadline,notes,genre);const task={id:uid(),name,deadline,notes,genre,steps,color:colors[state.tasks.length%colors.length]};
      state.tasks.push(task);save();expanded.add(task.id);viewYear=parseDate(deadline).getFullYear();viewMonth=parseDate(deadline).getMonth();selectedDate=deadline;
      $("#taskDialog").close();render();showToast("工程を作成して保存しました");}
  });
  function addStep(taskId){const name=prompt("追加する工程名");if(!name?.trim())return;const due=prompt("期限（YYYY-MM-DD）※空欄でもOK",state.tasks.find(t=>t.id===taskId).deadline)||"";const t=state.tasks.find(t=>t.id===taskId);t.steps.push({id:uid(),name:name.trim(),deadline:/^\d{4}-\d{2}-\d{2}$/.test(due)?due:"",done:false,estimateHours:1,estimateDays:0.2});save();render();expanded.add(taskId);renderTasks()}
  function editTask(id){openEditTaskDialog(id)}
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
  $("#customAccent").addEventListener("input",e=>{state.customAccent=e.target.value;state.theme="custom";save();applyTheme()});
  $("#customSub").addEventListener("input",e=>{state.customSub=e.target.value;state.theme="custom";save();applyTheme()});
  $("#showNotesSetting").addEventListener("change",e=>{state.showNotes=e.target.checked;save();render()});
  $$(".settings-tab").forEach(b=>b.addEventListener("click",()=>{$$(".settings-tab").forEach(x=>x.classList.toggle("active",x===b));$("#settingsGeneral").classList.toggle("hidden",b.dataset.settingsTab!=="general");$("#settingsTemplates").classList.toggle("hidden",b.dataset.settingsTab!=="templates");if(b.dataset.settingsTab==="templates")renderTemplateEditor()}));
  function renderTemplateEditor(){
    const root=$("#templateEditor");root.innerHTML="";const data=getTemplates();
    const labels={illustration:"イラスト・一枚絵",mv:"MV・映像制作",live2d:"Live2D",animation2d:"手描き2Dアニメーション",installation:"展示・インスタレーション",game:"ゲーム",music:"楽曲制作",other:"その他"};
    Object.entries(data).forEach(([key,items])=>{
      const group=document.createElement("details");group.className="template-group";group.dataset.key=key;
      const summary=document.createElement("summary");const custom=(state.customTemplates||[]).find(t=>"custom_"+t.id===key);summary.textContent=custom?custom.name:(labels[key]||key);group.append(summary);
      if(custom){const del=document.createElement("button");del.type="button";del.className="text-button";del.textContent="このテンプレートを削除";del.addEventListener("click",()=>{if(!confirm(`「${custom.name}」を削除しますか？`))return;state.customTemplates=state.customTemplates.filter(t=>t.id!==custom.id);save();renderTemplateEditor();refreshCustomGenreOptions()});group.append(del)}
      const rows=document.createElement("div");rows.className="template-rows";
      items.forEach((item,index)=>{const row=document.createElement("div");row.className="template-row";const name=document.createElement("input");name.type="text";name.value=item[0];name.maxLength=60;name.setAttribute("aria-label","工程名");const hours=document.createElement("input");hours.type="number";hours.min="0.5";hours.step="0.5";hours.value=item[1];hours.setAttribute("aria-label","作業時間（時間）");const unit=document.createElement("span");unit.textContent="h";row.append(name,hours,unit);rows.append(row)});
      const add=document.createElement("button");add.type="button";add.className="secondary-button";add.textContent="＋ 工程を追加";add.addEventListener("click",()=>{const row=document.createElement("div");row.className="template-row";const n=document.createElement("input");n.type="text";n.placeholder="工程名";n.value="新しい工程";const h=document.createElement("input");h.type="number";h.min="0.5";h.step="0.5";h.value="1";const u=document.createElement("span");u.textContent="h";row.append(n,h,u);rows.append(row)});
      group.append(rows,add);root.append(group);
    });
  }
  $("#createTemplateBtn").addEventListener("click",()=>{const name=$("#newTemplateName").value.trim();if(!name){showToast("テンプレート名を入力してください");return}const id=uid();state.customTemplates=state.customTemplates||[];state.customTemplates.push({id,name,steps:[["企画・準備",2],["制作",8],["確認・修正",2],["仕上げ",2]]});save();$("#newTemplateName").value="";renderTemplateEditor();refreshCustomGenreOptions();showToast("新しいテンプレートを作成しました")});
  $("#saveTemplatesBtn").addEventListener("click",()=>{
    const next={};const customMap=new Map((state.customTemplates||[]).map(t=>["custom_"+t.id,t]));
    $$("#templateEditor .template-group").forEach(group=>{const rows=[...group.querySelectorAll(".template-row")];const key=group.dataset.key;const steps=rows.map(row=>[row.querySelector('input[type="text"]').value.trim()||"工程",Math.max(0.5,Number(row.querySelector('input[type="number"]').value)||0.5)]);if(customMap.has(key))customMap.get(key).steps=steps;else next[key]=steps});
    state.templateOverrides=next;save();showToast("工程テンプレートを保存しました")
  });
  // Daily reminder: reliable while the PWA is open; background delivery needs a Web Push server.
  function reminderMessage(){const pending=state.tasks.flatMap(t=>(t.steps||[]).filter(s=>!s.done).map(s=>({task:t,step:s,due:s.deadline||t.deadline}))).sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"))[0];return pending?`今日は「${pending.task.name}」の「${pending.step.name}」を進めましょう。`:(state.tasks.length?"今日は制作を少し進めてみましょう！":"今日は新しい制作の計画を立ててみましょう！")}
  async function checkDailyReminder(){if(!state.dailyReminderEnabled||!('Notification' in window)||Notification.permission!=="granted")return;const now=new Date(),todayKey=iso(now),[hh,mm]=(state.dailyReminderTime||"09:00").split(":").map(Number);if(now.getHours()*60+now.getMinutes()<hh*60+mm||state.lastNotifiedDate===todayKey)return;try{const reg=await navigator.serviceWorker?.ready;if(reg)await reg.showNotification("つくるログ｜今日の制作",{body:reminderMessage(),icon:"./icon.svg",badge:"./icon.svg",tag:"tsukuru-daily-"+todayKey});else new Notification("つくるログ｜今日の制作",{body:reminderMessage()});state.lastNotifiedDate=todayKey;save()}catch(e){console.warn("通知を表示できませんでした",e)}}
  $("#dailyReminderEnabled").addEventListener("change",e=>{state.dailyReminderEnabled=e.target.checked;save();if(e.target.checked)checkDailyReminder()});
  $("#dailyReminderTime").addEventListener("change",e=>{state.dailyReminderTime=e.target.value||"09:00";save()});
  $("#enableNotificationsBtn").addEventListener("click",async()=>{if(!("Notification" in window)){showToast("この環境では通知に対応していません");return}const permission=await Notification.requestPermission();showToast(permission==="granted"?"通知を許可しました":"通知が許可されていません");if(permission==="granted")checkDailyReminder()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkDailyReminder()});window.addEventListener("focus",checkDailyReminder);setInterval(checkDailyReminder,30000);
  if("serviceWorker" in navigator && location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  render();
})();