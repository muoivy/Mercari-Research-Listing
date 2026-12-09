  function taskInit(kind,total){
    if(task&&!task.finished)throw new Error('Đang có tác vụ khác. Hãy hoàn thành hoặc dừng trước.');
    task={kind,startedAt:Date.now(),total,done:0,paused:false,stop:false,finished:false,stopReason:null};
    lastStartAt=0;
    setTaskButtons();
    progressText(kind==='collect'?'Collect Products đang chạy':kind==='gallery'?'Gallery Downloader đang chạy':'Fetch Metrics đang chạy','Không đóng Dashboard khi đang chạy.',0,total);
    log('INFO','TASK_BEGIN',{kind,total});
    return task;
  }
  async function taskFinish(t,summary){
    t.finished=true;
    const status=t.stop?`Đã dừng (${t.stopReason||'Stop'})`:'Đã hoàn tất';
    progressText(`${status} · ${t.kind==='collect'?'Collect':t.kind==='gallery'?'Gallery':'Fetch'}`,summary,t.done,t.total);
    by('request-state').textContent=t.stop?'Đã dừng an toàn':'Không có request đang chạy';
    log('INFO','TASK_FINISH',{kind:t.kind,done:t.done,total:t.total,stopReason:t.stopReason});
    await refreshDB();
    setTaskButtons();
    if(by('auto-log')?.checked)exportLog().catch(e=>console.warn(e));
  }
