package cz.brownassociates.radim;

import android.app.*;
import android.os.Bundle;
import android.content.*;
import android.database.*;
import android.database.sqlite.*;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.text.SimpleDateFormat;
import java.util.*;

public class MainActivity extends Activity {
    DB db; LinearLayout list; int ink=Color.rgb(28,30,35);
    int dp(int n){return (int)(n*getResources().getDisplayMetrics().density);}
    TextView text(String s,int size){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(ink);t.setPadding(0,dp(8),0,dp(8));return t;}
    Button button(String s,Runnable r){Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setOnClickListener(v->r.run());return b;}
    void page(String title){LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setBackgroundColor(0xfff6f6f3);
        TextView h=text("RADIM  •  "+title,18);h.setTextColor(-1);h.setBackgroundColor(ink);h.setPadding(dp(18),dp(18),dp(18),dp(18));root.addView(h);
        ScrollView sc=new ScrollView(this);list=new LinearLayout(this);list.setOrientation(1);list.setPadding(dp(18),dp(14),dp(18),dp(20));sc.addView(list);root.addView(sc,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);}
    EditText field(String hint){EditText e=new EditText(this);e.setHint(hint);e.setTextSize(15);list.addView(e);return e;}
    @Override public void onCreate(Bundle b){super.onCreate(b);db=new DB(this);home();}
    void home(){page("PRÁVNÍ AGENDA");list.addView(text("Vaše práva, naše priorita.",24));list.addView(text("Brown & Associates • offline evidence",14));
        list.addView(text("Incidenty: "+db.count("incidents")+"     Případy: "+db.count("cases"),16));
        list.addView(button("＋ Nový záznam o incidentu",this::incidentForm));list.addView(button("▤ Evidence incidentů",this::incidentList));
        list.addView(button("＋ Nový případ",this::caseForm));list.addView(button("▤ Evidence případů",this::caseList));
        list.addView(text("Data se ukládají lokálně v telefonu. Pravidelně vytvářejte bezpečné zálohy.",12));}
    void incidentForm(){page("NOVÝ INCIDENT");list.addView(text("Záznam o incidentu",22));
        EditText[] f={field("Název / stručný popis *"),field("Datum a čas"),field("Místo"),field("Oznamovatel / poškozený"),field("Podezřelá osoba"),field("Svědci"),field("Zasahující osoba / číslo odznaku"),field("Kategorie"),field("Podrobný popis"),field("Provedené úkony"),field("Důkazy a přílohy"),field("Stav")};
        f[1].setText(new SimpleDateFormat("dd.MM.yyyy HH:mm",Locale.getDefault()).format(new Date()));f[11].setText("Nový");
        list.addView(button("Uložit záznam",()->{if(f[0].getText().toString().trim().isEmpty()){f[0].setError("Vyplňte název");return;}
            String[] v=new String[12];for(int i=0;i<12;i++)v[i]=f[i].getText().toString();long id=db.addIncident(v);Toast.makeText(this,"Záznam uložen",Toast.LENGTH_SHORT).show();incidentDetail(id);}));
        list.addView(button("Zpět",this::home));}
    void incidentList(){page("EVIDENCE INCIDENTŮ");Cursor c=db.all("incidents");if(c.getCount()==0)list.addView(text("Zatím žádné záznamy.",14));
        while(c.moveToNext()){long id=c.getLong(0);String name=c.getString(1),date=c.getString(2);list.addView(button("#"+id+"  "+name+"\n"+date,()->incidentDetail(id)));}c.close();
        list.addView(button("＋ Nový incident",this::incidentForm));list.addView(button("Zpět",this::home));}
    void incidentDetail(long id){page("DETAIL INCIDENTU");Cursor c=db.one("incidents",id);if(!c.moveToFirst()){c.close();incidentList();return;}
        String[] labels={"Název","Datum a čas","Místo","Oznamovatel","Podezřelá osoba","Svědci","Zasahující osoba","Kategorie","Popis","Provedené úkony","Důkazy","Stav"};
        String[] v=new String[12];for(int i=0;i<12;i++){v[i]=c.getString(i+1);list.addView(text(labels[i],12));list.addView(text(v[i]==null?"—":v[i],15));}c.close();
        list.addView(button("Exportovat PDF",()->exportPdf(id,v)));list.addView(button("Zpět",this::incidentList));}
    void exportPdf(long id,String[] v){PdfDocument pdf=new PdfDocument();PdfDocument.Page p=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,1).create());
        Canvas c=p.getCanvas();Paint paint=new Paint(3);paint.setColor(ink);paint.setTextSize(18);paint.setTypeface(Typeface.DEFAULT_BOLD);c.drawText("RADIM – ZÁZNAM O INCIDENTU #"+id,40,50,paint);
        String[] labels={"Název","Datum a čas","Místo","Oznamovatel","Podezřelá osoba","Svědci","Zasahující osoba","Kategorie","Popis","Provedené úkony","Důkazy","Stav"};
        paint.setTypeface(Typeface.DEFAULT);paint.setTextSize(11);int y=90;for(int i=0;i<v.length&&y<800;i++){paint.setTypeface(Typeface.DEFAULT_BOLD);c.drawText(labels[i]+":",40,y,paint);y+=15;paint.setTypeface(Typeface.DEFAULT);
            String s=v[i]==null?"—":v[i];for(int j=0;j<s.length();j+=85){if(y>800)break;c.drawText(s.substring(j,Math.min(j+85,s.length())),40,y,paint);y+=14;}y+=7;}
        pdf.finishPage(p);Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("application/pdf");intent.putExtra(Intent.EXTRA_TITLE,"Incident_"+id+".pdf");pendingPdf=pdf;startActivityForResult(intent,44);}
    PdfDocument pendingPdf;
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==44&&result==RESULT_OK&&data!=null&&pendingPdf!=null){try(OutputStream o=getContentResolver().openOutputStream(data.getData())){pendingPdf.writeTo(o);Toast.makeText(this,"PDF exportováno",Toast.LENGTH_SHORT).show();}catch(Exception e){Toast.makeText(this,"Chyba PDF: "+e.getMessage(),Toast.LENGTH_LONG).show();}finally{pendingPdf.close();pendingPdf=null;}}}
    void caseForm(){page("NOVÝ PŘÍPAD");EditText[] f={field("Název případu *"),field("Klient"),field("Číslo spisu / případu"),field("Typ / oblast práva"),field("Datum založení"),field("Odpovědná osoba"),field("Stav"),field("Poznámky")};
        f[4].setText(new SimpleDateFormat("dd.MM.yyyy",Locale.getDefault()).format(new Date()));f[6].setText("Aktivní");
        list.addView(button("Uložit případ",()->{if(f[0].getText().toString().trim().isEmpty()){f[0].setError("Vyplňte název");return;}String[] v=new String[8];for(int i=0;i<8;i++)v[i]=f[i].getText().toString();db.addCase(v);caseList();}));
        list.addView(button("Zpět",this::home));}
    void caseList(){page("EVIDENCE PŘÍPADŮ");Cursor c=db.all("cases");if(c.getCount()==0)list.addView(text("Zatím žádné případy.",14));
        while(c.moveToNext())list.addView(text("#"+c.getLong(0)+"  "+c.getString(1)+"\nKlient: "+c.getString(2)+" • "+c.getString(7),15));c.close();
        list.addView(button("＋ Nový případ",this::caseForm));list.addView(button("Zpět",this::home));}
    static class DB extends SQLiteOpenHelper{
        DB(Context c){super(c,"radim.db",null,1);}
        public void onCreate(SQLiteDatabase d){d.execSQL("CREATE TABLE incidents(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,date TEXT,place TEXT,reporter TEXT,suspect TEXT,witnesses TEXT,officer TEXT,category TEXT,description TEXT,actions TEXT,evidence TEXT,status TEXT)");
            d.execSQL("CREATE TABLE cases(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,client TEXT,number TEXT,type TEXT,opened TEXT,owner TEXT,status TEXT,notes TEXT)");}
        public void onUpgrade(SQLiteDatabase d,int a,int b){}
        long addIncident(String[] v){ContentValues x=new ContentValues();String[] k={"title","date","place","reporter","suspect","witnesses","officer","category","description","actions","evidence","status"};for(int i=0;i<k.length;i++)x.put(k[i],v[i]);return getWritableDatabase().insert("incidents",null,x);}
        void addCase(String[] v){ContentValues x=new ContentValues();String[] k={"title","client","number","type","opened","owner","status","notes"};for(int i=0;i<k.length;i++)x.put(k[i],v[i]);getWritableDatabase().insert("cases",null,x);}
        Cursor all(String t){return getReadableDatabase().rawQuery("SELECT * FROM "+t+" ORDER BY id DESC",null);}
        Cursor one(String t,long id){return getReadableDatabase().rawQuery("SELECT * FROM "+t+" WHERE id=?",new String[]{""+id});}
        int count(String t){Cursor c=getReadableDatabase().rawQuery("SELECT COUNT(*) FROM "+t,null);c.moveToFirst();int n=c.getInt(0);c.close();return n;}
    }
}