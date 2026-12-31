package android.app;
import android.content.*;
public class Activity extends Context { Intent in; public void setIntent(Intent i) { in = i; } public Intent getIntent() { return in; } protected void onCreate(android.os.Bundle b) {} public void finish() {} public void overridePendingTransition(int a, int b) {} public void callCreate() { onCreate(null); } }
