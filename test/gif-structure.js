// Independent block reader: validates the encoded GIF container, not encoder internals.
export function gifStructure(bytes){
 let at=13;const word=i=>bytes[i]|bytes[i+1]<<8,table=()=>{const count=2**((bytes[at-1]&7)+1),colors=[];for(let i=0;i<count;i++){colors.push([...bytes.slice(at,at+3)]);at+=3;}return colors;};
 let global=[];if(bytes[10]&128){const count=2**((bytes[10]&7)+1);for(let i=0;i<count;i++){global.push([...bytes.slice(at,at+3)]);at+=3;}}
 const frames=[];let control;const skip=()=>{while(bytes[at])at+=1+bytes[at];at++;};
 while(at<bytes.length){const block=bytes[at++];if(block===0x3b)return{width:word(6),height:word(8),global,frames};if(block===0x21){const kind=bytes[at++];if(kind===0xf9){const size=bytes[at++];control={flags:bytes[at],delay:word(at+1),transparentIndex:bytes[at+3]};at+=size+1;}else skip();}else if(block===0x2c){const width=word(at+4),height=word(at+6);at+=8;const flags=bytes[at++],palette=flags&128?table():global;at++;skip();frames.push({width,height,palette,...control});}else throw Error('Unknown GIF block '+block);}
 throw Error('Missing GIF trailer');
}
