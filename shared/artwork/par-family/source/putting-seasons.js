// Offline companion to putting-course.html. The month names here are outfit IDs,
// so a championship that moves also brings its course conditions with it.
function seasonalCourses(c, base, S, left) {
  // Close-cut grass, collar, rough, deep water, reflected sky, mower rake, stripe contrast.
  const looks = [
    ["Winter",    "#b5905c","#947043","#bda26e","#264660","#a3cce0", .38,.095],
    ["Heart",     "#c29b68","#a77e46","#bd895a","#543f57","#efadb0",-.33,.075],
    ["Clover",    "#58a963","#237d4b","#478138","#0c5262","#80cab4", .76,.092],
    ["Masters",   "#8cbd58","#367238","#568c48","#0b4950","#92cbae",-.53,.062],
    ["",          "#7fb856","#3b8039","#548044","#154663","#ffcf81", .28,.125],
    ["Us",        "#b7be64","#849342","#bf9b4e","#154563","#9ad0d7",-.84,.056],
    ["Links",     "#50794b","#476040","#8b804c","#152e47","#93b0b8", .03,.042],
    ["Summer",    "#afc45e","#91994a","#d6a951","#006178","#96eadc", .95,.075],
    ["Club",      "#81a14f","#48733a","#98723c","#253a49","#f4bb77",-.18,.105],
    ["Spooky",    "#586343","#3c4435","#8c5033","#191934","#a7849c",-.64,.050],
    ["Harvest",   "#a17a43","#835b35","#a7562d","#403639","#e9aa60", .59,.078],
    ["Christmas", "#ac7543","#876040","#ad8750","#162f4e","#65a1bf",-.35,.100],
  ];
  const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
  const {width, height} = base, out = c.createImageData(width, height);
  // Sample the same land boundary and grain for every plate.
  const field = new Float32Array(width*height*5);
  for (let j=0, k=0; j<height; j++) {
    const y=780+(j+.5)/S, z=498/(y-600), d=1500*z;
    for (let i=0; i<width; i++, k+=5) {
      const px=left+(i+.5)/S, x=(px-860)*z;
      const onLand=land(x,d);
      field[k]=onLand ? 1 : 0;
      if (!onLand) continue;
      const g=green(x,d);
      field[k+1]=g;
      field[k+2]=sandAt(x,d);
      field[k+3]=fbm(x*.013+4,d*.016+15);
      field[k+4]=noise(x*.34,d*.09)*.45+noise(x*.93,d*.42)*.55;
    }
  }

  for (const [id, greenInk, collarInk, roughInk, deep, reflection, rake, contrast] of looks) {
    const turf=rgb(greenInk), fringe=rgb(collarInk), rough=rgb(roughInk);
    const water=rgb(deep), shine=rgb(reflection);
    const winter=["Winter","Heart","Christmas"].includes(id), thaw=id==="Heart", fresh=id==="Christmas";
    const powder=fresh ? [184,208,228] : thaw ? [251,224,213] : [227,242,249];
    const sun={Winter:910, Heart:749, Masters:683, "":931, Summer:944, Club:655, Spooky:911, Christmas:958}[id];
    const D=out.data;
    for (let j=0, k=0, f=0; j<height; j++) {
      const y=780+(j+.5)/S, z=498/(y-600), d=1500*z;
      for (let i=0; i<width; i++, k+=4, f+=5) {
        const px=left+(i+.5)/S, x=(px-860)*z;
        const r=base.data[k], g=base.data[k+1], b=base.data[k+2];
        let color;
        if (field[f]) {
          const edge=field[f+1], bunker=field[f+2], patch=field[f+3], blade=field[f+4];
          const cut=1-step(.876,.911,edge);
          const stripe=Math.sin((x+rake*d)*Math.PI/110);
          const cross=Math.sin((d-rake*x)*Math.PI/153);
          const bands=id==="Club" ? stripe*cross : id==="" ? stripe : .72*stripe+.28*cross;
          const mow=1+contrast*(step(-.28,.28,bands)-.5)*1.55;
          const texture=.99+(patch-.5)*.21+(blade-.5)*.24+(g/255-.65)*.15;
          color=mix(fringe,rough,step(.92,1,edge)*(.52+.46*patch));
          color=lit(mix(color,lit(turf,mow),cut),texture);
          if (id==="Summer" || id==="Us") {
            const dry=step(.23,.85,edge)*step(.4,.78,patch);
            color=mix(color,lit([213,171,93],texture),dry*.68);
          }
          if (id==="Links") color=lit(color,.86+fbm(px*.006,y*.009)*.28);
          if (bunker<1.16) {
            const sand=lit([r,g,b],id==="Links"?.69:id==="Spooky"?.56:1);
            color=mix(color,sand,1-step(.99,1.10,bunker));
          }
          if (winter) {
            // Wind fills hollows at the far fringe, bunker and near lip. Two
            // independent banks leave a clear break from shoes to cup, not a cutout.
            const dune=fbm(px*.006,y*.012), crust=fbm(px*.047,y*.078);
            const depth=(dune-.5)*121+(patch-.5)*49+(crust-.5)*17+(blade-.5)*9;
            const wind=px+(fresh?152:thaw?-97:0);
            const back=1037+27*Math.sin(wind*.016)+17*Math.sin(wind*.031+4)+depth;
            const front=1249+26*Math.sin(wind*.014+3)+12*Math.sin(wind*.042)-depth;
            const retreat=thaw ? 67 : fresh ? -13 : 0;
            const bank=Math.max(back-y,y-front)-retreat;
            const guard=step(28,72,Math.abs(y-1144)+(crust-.5)*13) + step(317,475,Math.abs(px-755));
            let cover=Math.max(bank, (edge-.9)*310+depth-retreat*.27, (1.1-bunker)*75+depth*.33);
            if (thaw) cover=Math.min(cover, (dune-.5)*154+(crust-.5)*34+11);
            cover=Math.min(cover,(guard-.3)*100);
            if (d>2600) cover=thaw ? (dune-.5)*86 : 40;
            const frost=step(-37,0,cover);
            const snow=lit(powder,.90+.12*dune+.05*crust+.038*blade);
            const shade=lit([116,155,186],fresh?.81:1);
            color=mix(color,lit([196,167,126],texture),frost*.48);
            color=mix(color,mix(shade,snow,step(-1,10,cover)),step(-3,1,cover));
            if (cover>0) color=lit(color,1+.07*(1-step(4,23,cover)));
          }
        } else if (r>g && g>b && d<3000) {
          // Timber, including the reflected piles under the waterline.
          color=lit([r,g,b],winter?.79:id==="Spooky"?.61:.93);
          if (winter && !thaw && r>150 && y<1340) color=mix(color,powder,step(148,178,r)*.91);
        } else {
          const reflection=step(65,169,g)*.53;
          color=mix(water,shine,reflection);
          color=lit(color,.61+g*.004);
          if (sun !== undefined) {
            const mirror=1-step(8,212+Math.max(0,y-1500)*.23,Math.abs(px-sun+(g-110)*1.35));
            color=mix(color,shine,mirror*step(100,152,g)*.53);
          }
        }
        D[k]=color[0]; D[k+1]=color[1]; D[k+2]=color[2]; D[k+3]=255;
      }
    }
    c.putImageData(out,0,0);
    courseEdges(c,id);
    save(`Putt${id}Course`,c.canvas,'image/jpeg',.85);
  }
}

// All dressing is baked into the same camera plane as its underlying surface.
function courseEdges(c,id,bankOnly=false) {
  const dot=(x,y,w,h,color)=>{
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
  };
  const line=(x,y,u,v,color,width)=>{
    c.lineWidth=width; c.strokeStyle=color; c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); c.stroke();
  };
  const pick=(i,palette)=>palette[Math.floor(noise(i*19,84)*palette.length)];
  const blossom=(x,y,r,color)=>{
    for(let k=0;k<5;k++)dot(x+r*Math.sin(k*1.257),y+r*Math.cos(k*1.257),r*.87,r*.8,color);
    dot(x,y,r*.53,r*.5,"#ffcd65");
  };
  // Find the curved collar of the island from the same perspective projection as turf().
  const collar=(x)=>{
    let lo=1070,hi=1330;
    for(let n=0;n<10;n++) {
      const y=(lo+hi)/2,z=498/(y-600);
      if(green((x-860)*z,1500*z)<.94)lo=y; else hi=y;
    }
    return lo;
  };
  c.save();
  if (!bankOnly && (id==="" || id==="Club" || id==="Us")) {
    const coats=["#f4f1e6","#e9e4d2","#ae5542","#385977","#e6b55c","#27473a","#8db7d6","#f4e8cf"];
    for(let row=0;row<(id==="Club"?1:3);row++)for(let x=-400+row*3;x<2100;x+=10){
      if(noise(x*.005+row*.045,40)<.48 || noise(x,4)<.15)continue;
      const y=804+row*6;
      dot(x,y+5,4,2,"#1a291055");
      c.fillStyle=pick(x,coats); c.fillRect(x-2.5,y,5,7);
      dot(x,y-1,2.2,2.2,noise(x,17)>.5?"#f1c397":"#8d6448");
    }
  }
  if (["Clover","Masters","Heart","Club","Us","Summer"].includes(id)) {
    const colors={
      Clover:["#21674a","#6eac47","#4b9141","#e4efaf"],
      Masters:["#8d2447","#d23268","#ff89ac","#fcdfc6","#ef6386"],
      Heart:["#9f6544","#dab78a","#f3d7bf"],
      Club:["#89893b","#cd9239","#eab34c","#923e1d"],
      Us:["#92742e","#c6954d","#d8c070","#a5984a"],
      Summer:["#b88a2f","#ffcf69","#8e9740","#df943a"]
    }[id];
    const blooms=id==="Masters", dry=id==="Us" || id==="Summer";
    const rise=x=>10+(blooms?66:dry?38:24)*step(.18,.82,noise(x*.008,17));
    // Both surfaces meet at y=800. Paint the whole hedge before its flowers.
    for(let x=-425;x<2122;x+=7){
      const h=rise(x);
      dot(x,804-h*.36,11,10+h*.46,dry?"#75672d":id==="Heart"?"#734337":"#234a27");
    }
    for(let x=-425;x<2122;x+=2){
      const h=rise(x);
      if (dry) {
        const y=808-h*noise(x,21);
        line(x,809,x+7,y,pick(x,colors),2);
        if(id==="Summer")dot(x+7,y,3,4,"#ffca72");
      } else {
        for(let j=0;j<4;j++){
          const y=806-h*noise(x,j+1);
          const r=2+noise(x,j)*4;
          if (blooms && j===0) blossom(x,y,r*.62,pick(x+j,colors));
          else dot(x,y,r,r*.85,pick(x+j,colors));
        }
      }
    }
  }
  if (bankOnly) { c.restore(); return; }
  for(let i=0;i<950;i++) {
    const x=248+noise(i,27+Math.floor(i/512))*1160;
    const y=collar(x)+noise(i,83+Math.floor(i/512))*22-4;
    if(y<1185) continue;
    const size=1+noise(i,66)*3.7;
    const cluster=noise(x*.018,5);
    if (id==="Clover" && cluster>.55 && i%3===0) {
      line(x,y,x-2,y-6,"#255f32",1.5);
      for(let k=0;k<3;k++){
        const a=k*2.094;
        dot(x+size*Math.sin(a),y-6+size*Math.cos(a),size*1.1,size*.92,k===1?"#91cb53":"#377e34");
      }
      if(i%9===0)blossom(x,y-10,1.9,"#fff6d1");
    } else if(id==="Masters" && cluster>.54 && i%3===0){
      blossom(x,y-5,size,pick(i,["#ed5576","#ff9baf","#fff1dd","#ba294d"]));
    } else if(["Us","Summer","Links","Heart","Harvest"].includes(id) && cluster>.38){
      const links=id==="Links", h=size*(links?10:id==="Us"?8:4);
      const dx=links?h*(.46+.36*noise(i,57)):(noise(i,94)-.5)*h;
      const blade=links?["#c1b578","#656730","#51552f"]:["#f3cf78","#af7735","#795429"];
      c.strokeStyle=pick(i,blade); c.lineWidth=1.4;
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+dx*.22,y-h*.59,x+dx,y-h); c.stroke();
      if(i%5===0)line(x+dx*.79,y-h*.78,x+dx,y-h,pick(i,blade),3);
    }
  }
  // Fallen leaves on the fringe and, more sparsely, on the back shelf of the green.
  if(["Club","Spooky","Harvest"].includes(id)) {
    const count=id==="Club"?58:id==="Spooky"?152:244;
    for(let i=0;i<count;i++){
      const x=316+noise(i,201)*1016;
      const y=i%3===1 ? 959+noise(i,53)*111 : collar(x)-noise(i,23)*58+15;
      if(y>1068 && y<1197)continue;
      const r=4+noise(i,162)*6;
      c.save(); c.translate(x,y); c.rotate(noise(i,39)*Math.PI);
      dot(1,2,r,r*.44,"#46240955");
      dot(0,0,r,r*.45,pick(i,id==="Spooky"?["#a94924","#703527","#d57639"]:["#db812a","#b44119","#ffc251","#8a4117"]));
      line(-r,0,r*.48,0,"#64280d88",1.2); c.restore();
    }
  }
  if (id==="Winter" || id==="Christmas" || id==="Heart") {
    // Wind-scoured tongues left along the green's shoulder; no snow on the stroke.
    for (let i=0;i<2200;i++) {
      const x=342+noise(i,147)*980, y=1006+noise(i,83)*299;
      const z=498/(y-600);
      if ((y>1090 && y<1190) || !land((x-860)*z,1500*z))continue;
      if (fbm(x*.021,y*.065)<(id==="Heart"?.63:.52))continue;
      const r=noise(i,126)*2.3;
      dot(x,y,r*1.45,r*.62,id==="Christmas"?"#e6f1ff99":"#fffdf28c");
    }
  }
  c.restore();
}

function seasonalTrees() {
  for (const id of ["Thaw","LinksDunes","Gold","Bare"]) {
    const cv=document.createElement('canvas'); cv.width=2500; cv.height=300;
    const c=cv.getContext('2d'); c.translate(400,-500);
    const rose=id==="Thaw", links=id==="LinksDunes", early=id==="Gold";
    for(let row=0; row<3; row++){
      const hill=links?["#788f95","#5e7474","#4c5a42"]:rose?["#b78085","#865a64","#624351"]:
                 early?["#a99956","#8a7c35","#394e2a"]:["#a06445","#894330","#572e29"];
      const ridge=x=>(links?682:711)+row*37+(noise(x*.004,row+3)-.5)*(links?119:67);
      c.fillStyle=hill[row]; c.beginPath(); c.moveTo(-400,810);
      for(let x=-400;x<=2120;x+=7)c.lineTo(x,ridge(x));
      c.lineTo(2120,810); c.fill();
      if(links) {
        if(row===0){
          c.fillStyle="#e9debf"; c.beginPath();
          c.moveTo(828,736); c.lineTo(839,587); c.lineTo(854,587); c.lineTo(866,736); c.fill();
          c.fillStyle="#794b3f"; c.fillRect(836,620,21,24);
          c.fillStyle="#233d47"; c.fillRect(830,581,33,9); c.fillRect(834,559,25,23);
          c.beginPath(); c.moveTo(828,560); c.lineTo(847,541); c.lineTo(865,560); c.fill();
          c.fillStyle="#ffe8a8"; c.fillRect(839,563,15,14);
        }
        for(let x=-400;x<=2100;x+=2){
          const y=ridge(x)+3;
          c.strokeStyle=hill[row]; c.beginPath(); c.moveTo(x,y);
          c.lineTo(x+12*rnd(),y-rnd()*21); c.stroke()
        }
        continue;
      }
      for(let x=-438;x<2160;x+=34+rnd()*56){
        const base=ridge(x)+34,h=93+rnd()*104-row*15;
        c.save(); c.translate(x,base); c.scale(h/140,h/140);
        const wood=rose?["#b57e86","#714b5b","#453440"]:early?["#a9924d","#6c6036","#414323"]:["#ad6241","#73402e","#482825"];
        c.strokeStyle=wood[row]; c.lineCap="round";
        function twig(x,y,length,a,w){
          const tx=x+Math.sin(a)*length,ty=y-Math.cos(a)*length;
          c.lineWidth=w; c.beginPath(); c.moveTo(x,y); c.lineTo(tx,ty); c.stroke();
          if(w>1.5){
            twig(tx,ty,length*.75,a-.18-rnd()*.55,w*.61);
            twig(tx,ty,length*.69,a+.21+rnd()*.55,w*.61);
          }
        }
        twig(0,0,46,(rnd()-.5)*.23,11);
        if(early || rnd()<(rose?.27:.64)){
          const crown=early?["#806f2d","#91a146","#5c792c","#e5ab35","#bb782b"]:
                      rose?["#b7878b","#99626c","#704856"]:["#b05c27","#93351e","#723926","#914022"];
          const color=crown[Math.floor(rnd()*crown.length)];
          c.fillStyle=color;
          for(let k=0;k<60;k++){
            const a=rnd()*Math.PI*2, r=Math.sqrt(rnd());
            c.beginPath(); c.arc(Math.cos(a)*r*47,-103+Math.sin(a)*r*36,5+rnd()*13,0,Math.PI*2); c.fill();
          }
        }
        c.restore();
      }
    }
    if (early || rose) courseEdges(c,early?"Club":"Heart",true);
    save("Putt"+id,cv,"image/png");
  }
}
