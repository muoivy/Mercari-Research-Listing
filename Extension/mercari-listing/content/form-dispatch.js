  const STEPS = { template:stepTemplate, title:stepTitle, brand:stepBrand, description:stepDescription, 'direct-category':stepDirectCategory, 'direct-condition':stepDirectCondition,
    condition:stepCondition, shipping:stepShipping, price:stepPrice, size:stepDynamicSize,
    'size-recheck':stepSizeRecheck,'shipping-payer':stepShippingPayer };

  async function testStep(name,c) {
    const action = STEPS[name];
    if (!action) throw new Error('Unknown step: ' + name);
    const started = Date.now();
    emit('STEP_START', { step:name, before:domSnapshot() });
    try {
      const result = await action(c);
      emit('STEP_OK', { step:name, message:result, durationMs:Date.now()-started, after:domSnapshot() }, 'SUCCESS');
      return result;
    } catch (error) {
      emit('STEP_FAILED', { step:name, error:String(error?.message || error),durationMs:Date.now()-started, after:domSnapshot() }, 'ERROR');
      if(directMode(c)&&name==='shipping'&&!String(error?.message||error).startsWith('DIRECT_FORM_REVIEW:')){
        throw Error('DIRECT_FORM_REVIEW: Shipping chưa được xác minh: '+String(error?.message||error)+'. Kiểm tra form, sau đó Tiếp tục Queue.');
      }
      if(directMode(c)&&['brand','direct-condition'].includes(name)){
        throw Error('DIRECT_FORM_REVIEW: '+(name==='brand'?'No brand / Not sure':'Condition')+' chưa xác minh được: '+String(error?.message||error)+'. Kiểm tra form, sau đó Tiếp tục Queue.');
      }
      throw error;
    }
  }

