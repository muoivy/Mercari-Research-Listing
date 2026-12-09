  // Mercari displays a square gallery crop. Pad the source onto a square
  // BEFORE assigning files to the native input; never crop or stretch it.
  // Keep original square files byte-for-byte and leave the research DB alone.
  const MERCARI_PHOTO_SIDE = 1600;
  async function preparePhotoForMercari(file) {
    let bitmap=null, canvas=null;
    try {
      bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
      const width=bitmap.width, height=bitmap.height;
      if (!width || !height) throw new Error('Image has invalid dimensions.');
      if (width===height) return {file,width,height,outputWidth:width,outputHeight:height,padded:false};
      const side=MERCARI_PHOTO_SIDE;
      const scale=side/Math.max(width,height);
      // Floating-point destinations preserve the aspect ratio even for panoramas.
      const dw=width*scale, dh=height*scale;
      canvas=document.createElement('canvas');
      canvas.width=side;canvas.height=side;
      const ctx=canvas.getContext('2d',{alpha:false});
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,side,side);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      ctx.drawImage(bitmap,(side-dw)/2,(side-dh)/2,dw,dh);
      const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>{
        if (!value || !value.size || value.type!=='image/jpeg') reject(new Error('JPEG encoding failed.'));
        else resolve(value);
      },'image/jpeg',0.94));
      const name=(file.name.replace(/\.[^.]+$/,'')||'image')+'-square.jpg';
      return {file:new File([blob],name,{type:blob.type,lastModified:file.lastModified}),
        width,height,outputWidth:side,outputHeight:side,padded:true};
    } finally {
      if (bitmap) bitmap.close();
      if (canvas) {canvas.width=0;canvas.height=0;}
    }
  }

